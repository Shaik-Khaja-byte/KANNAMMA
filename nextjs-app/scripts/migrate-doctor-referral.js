// Idempotent MySQL migration & seed script for Doctor Appointment & Referral System
const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');
const bcrypt = require('bcryptjs');

function loadEnv() {
  for (const file of ['.env.local', '.env']) {
    const p = path.join(__dirname, '..', file);
    if (fs.existsSync(p)) {
      const content = fs.readFileSync(p, 'utf8');
      for (const line of content.split(/\r?\n/)) {
        const trimmed = line.trim();
        if (!trimmed || trimmed.startsWith('#')) continue;
        const eq = trimmed.indexOf('=');
        if (eq === -1) continue;
        const key = trimmed.slice(0, eq).trim();
        let val = trimmed.slice(eq + 1).trim();
        if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
          val = val.slice(1, -1);
        }
        if (!(key in process.env)) {
          process.env[key] = val;
        }
      }
    }
  }
}

async function columnExists(conn, db, table, column) {
  const [rows] = await conn.query(
    `SELECT COUNT(*) AS cnt FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ? AND COLUMN_NAME = ?`,
    [db, table, column]
  );
  return rows[0].cnt > 0;
}

async function addColumnIfMissing(conn, db, table, column, definition) {
  if (!(await columnExists(conn, db, table, column))) {
    await conn.query(`ALTER TABLE \`${table}\` ADD COLUMN \`${column}\` ${definition}`);
    console.log(`Added ${table}.${column}`);
  }
}

function toUsername(name) {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '.')
    .replace(/^\.+|\.+$/g, '');
}

const SEEDED_DOCTORS = [
  {
    name: 'Dr. Ananya Deshmukh',
    specialization: 'Senior Gynecologist & Obstetrician',
    gender: 'female',
    hospital_name: 'Ramapura Mother & Child Hospital',
    hospital_address: '14 Main Road, Ramapura, Bengaluru South 560083',
    latitude: 12.8465,
    longitude: 77.5912,
    contact_number: '+91-98451-20101',
    availability_status: 'available',
  },
  {
    name: 'Dr. Kavya Rao',
    specialization: 'Obstetrician & High-Risk Pregnancy Specialist',
    gender: 'female',
    hospital_name: 'Ramapura Mother & Child Hospital',
    hospital_address: '14 Main Road, Ramapura, Bengaluru South 560083',
    latitude: 12.8465,
    longitude: 77.5912,
    contact_number: '+91-98451-20102',
    availability_status: 'available',
  },
  {
    name: 'Dr. Meenakshi Iyer',
    specialization: 'Consultant Gynecologist & Obstetrician',
    gender: 'female',
    hospital_name: 'Hosur Maternity & Nursing Home',
    hospital_address: 'Bagalur Cross Road, Hosur 635109',
    latitude: 12.7425,
    longitude: 77.8268,
    contact_number: '+91-98451-20201',
    availability_status: 'available',
  },
  {
    name: 'Dr. Priya Kulkarni',
    specialization: 'OB-GYN & Fetal Medicine Specialist',
    gender: 'female',
    hospital_name: 'Kanakapura Maternal Care Hospital',
    hospital_address: 'NH-209 Hospital Circle, Kanakapura 562117',
    latitude: 12.548,
    longitude: 77.4215,
    contact_number: '+91-98451-20301',
    availability_status: 'available',
  },
  {
    name: 'Dr. Sunitha Gowda',
    specialization: 'Gynecologist & Obstetric Surgeon',
    gender: 'female',
    hospital_name: 'Nelamangala Women & Maternity Hub',
    hospital_address: 'B.H. Road, Nelamangala 562123',
    latitude: 13.0998,
    longitude: 77.3924,
    contact_number: '+91-98451-20401',
    availability_status: 'available',
  },
  {
    name: 'Dr. Deepika Shetty',
    specialization: 'Maternal Health & OB-GYN Consultant',
    gender: 'female',
    hospital_name: 'Anekal Community Maternity Hospital',
    hospital_address: 'PHC Road, Anekal 562106',
    latitude: 12.7124,
    longitude: 77.697,
    contact_number: '+91-98451-20501',
    availability_status: 'available',
  },
  {
    name: 'Dr. Nandini Menon',
    specialization: 'Senior Obstetrician & Perinatologist',
    gender: 'female',
    hospital_name: 'Vani Vilas Referral Maternity Center',
    hospital_address: 'KR Market Sector, Bengaluru 560002',
    latitude: 12.9615,
    longitude: 77.5755,
    contact_number: '+91-98451-20601',
    availability_status: 'available',
  },
  {
    name: 'Dr. Ayesha Siddiqui',
    specialization: 'Senior Gynecologist & Obstetrician',
    gender: 'female',
    hospital_name: 'Government Maternity Hospital',
    hospital_address: 'Hospital Road, Ballari, Karnataka 583101',
    latitude: 15.1469,
    longitude: 76.9214,
    contact_number: '+91-98451-20701',
    availability_status: 'available',
  },
  {
    name: 'Dr. Lakshmi Narayana',
    specialization: 'Consultant OB-GYN & Maternal Care',
    gender: 'female',
    hospital_name: 'Madhuri Nursing Home, Ballari',
    hospital_address: 'Infantry Road, Ballari, Karnataka 583104',
    latitude: 15.1489,
    longitude: 76.9154,
    contact_number: '+91-98451-20702',
    availability_status: 'available',
  },
];

async function main() {
  loadEnv();
  const dbName = process.env.DB_NAME || 'kannamma_db';
  const conn = await mysql.createConnection({
    host: process.env.DB_HOST || '127.0.0.1',
    port: parseInt(process.env.DB_PORT || '3306', 10),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: dbName,
  });

  try {
    // 1. Create doctors table
    await conn.query(`
      CREATE TABLE IF NOT EXISTS doctors (
        id INT AUTO_INCREMENT PRIMARY KEY,
        user_id INT NULL,
        name VARCHAR(255) NOT NULL UNIQUE,
        specialization VARCHAR(150) NOT NULL DEFAULT 'Gynecologist & Obstetrician',
        gender ENUM('female', 'male', 'other') NOT NULL DEFAULT 'female',
        hospital_name VARCHAR(255) NOT NULL,
        hospital_address TEXT NULL,
        latitude DOUBLE NULL,
        longitude DOUBLE NULL,
        contact_number VARCHAR(50) NULL,
        availability_status ENUM('available', 'busy', 'off_duty') NOT NULL DEFAULT 'available',
        password_hash VARCHAR(255) NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        INDEX idx_doctors_hospital (hospital_name),
        INDEX idx_doctors_user (user_id)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    // 2. Add assigned_doctor_id to mothers
    await addColumnIfMissing(conn, dbName, 'mothers', 'assigned_doctor_id', 'INT NULL');

    // 3. Create mother_nearby_hospitals table
    await conn.query(`
      CREATE TABLE IF NOT EXISTS mother_nearby_hospitals (
        id INT AUTO_INCREMENT PRIMARY KEY,
        mother_id INT NOT NULL,
        hospital_name VARCHAR(255) NOT NULL,
        address TEXT NULL,
        facility_type VARCHAR(100) DEFAULT 'Maternity Hospital',
        latitude DOUBLE NULL,
        longitude DOUBLE NULL,
        distance_km DOUBLE NOT NULL DEFAULT 0,
        source ENUM('overpass', 'nominatim', 'registry') DEFAULT 'overpass',
        matched_doctor_id INT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        INDEX idx_mnh_mother (mother_id),
        CONSTRAINT fk_mnh_mother FOREIGN KEY (mother_id) REFERENCES mothers(id) ON DELETE CASCADE,
        CONSTRAINT fk_mnh_doctor FOREIGN KEY (matched_doctor_id) REFERENCES doctors(id) ON DELETE SET NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    // 4. Create doctor_assignments table (links mothers <-> doctors <-> hospitals <-> ASHA referrals)
    await conn.query(`
      CREATE TABLE IF NOT EXISTS doctor_assignments (
        id INT AUTO_INCREMENT PRIMARY KEY,
        mother_id INT NOT NULL,
        doctor_id INT NOT NULL,
        asha_user_id INT NULL,
        asha_name VARCHAR(255) NULL,
        hospital_name VARCHAR(255) NOT NULL,
        distance_km DOUBLE NULL,
        urgency ENUM('critical', 'high', 'moderate', 'routine') NOT NULL DEFAULT 'routine',
        referral_notes TEXT NULL,
        consultation_status ENUM('pending', 'in_review', 'scheduled', 'completed', 'admitted') NOT NULL DEFAULT 'pending',
        doctor_remarks TEXT NULL,
        appointed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        INDEX idx_da_mother (mother_id),
        INDEX idx_da_doctor (doctor_id),
        INDEX idx_da_status (consultation_status),
        CONSTRAINT fk_da_mother FOREIGN KEY (mother_id) REFERENCES mothers(id) ON DELETE CASCADE,
        CONSTRAINT fk_da_doctor FOREIGN KEY (doctor_id) REFERENCES doctors(id) ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    // 5. Seed doctors idempotently with standardized password 'doctor@2026'
    const passwordHash = await bcrypt.hash('doctor@2026', 10);

    for (const doc of SEEDED_DOCTORS) {
      const username = toUsername(doc.name);

      // Ensure corresponding users row exists for unified session handling
      const [existingUsers] = await conn.query('SELECT id FROM users WHERE username = ?', [username]);
      let userId;
      if (existingUsers.length > 0) {
        userId = existingUsers[0].id;
        await conn.query(
          `UPDATE users SET name = ?, phone = ?, password_hash = ?, role = 'doctor', status = 'active', must_change_password = 0 WHERE id = ?`,
          [doc.name, doc.contact_number, passwordHash, userId]
        );
      } else {
        const [uRes] = await conn.query(
          `INSERT INTO users (username, phone, name, role, password_hash, facility_code, status, must_change_password)
           VALUES (?, ?, ?, 'doctor', ?, ?, 'active', 0)`,
          [username, doc.contact_number, doc.name, passwordHash, doc.hospital_name.slice(0, 40)]
        );
        userId = uRes.insertId;
      }

      // Upsert into doctors table without duplicating
      await conn.query(
        `INSERT INTO doctors (
          user_id, name, specialization, gender, hospital_name, hospital_address,
          latitude, longitude, contact_number, availability_status, password_hash
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON DUPLICATE KEY UPDATE
          user_id = VALUES(user_id),
          specialization = VALUES(specialization),
          gender = VALUES(gender),
          hospital_name = VALUES(hospital_name),
          hospital_address = VALUES(hospital_address),
          latitude = VALUES(latitude),
          longitude = VALUES(longitude),
          contact_number = VALUES(contact_number),
          availability_status = VALUES(availability_status),
          password_hash = VALUES(password_hash)`,
        [
          userId,
          doc.name,
          doc.specialization,
          doc.gender,
          doc.hospital_name,
          doc.hospital_address,
          doc.latitude,
          doc.longitude,
          doc.contact_number,
          doc.availability_status,
          passwordHash,
        ]
      );
    }

    console.log(`Seeded/verified ${SEEDED_DOCTORS.length} female gynecologists across 6 hospitals (password: doctor@2026).`);
  } finally {
    await conn.end();
  }
}

main().catch((err) => {
  console.error('Migration/seed failed:', err);
  process.exit(1);
});
