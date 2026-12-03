-- ═════════════════════════════════════════════════════════════════════
-- KANNAMMA — MySQL 8.0 Primary Database Schema
-- Phase 1: Authentication, Authorization, Users, and Domain Entities
-- ═════════════════════════════════════════════════════════════════════

CREATE DATABASE IF NOT EXISTS kannamma_db
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE kannamma_db;

-- 1. Users Table (Administrators, ASHA Workers, Doctors, ANC Coordinators)
CREATE TABLE IF NOT EXISTS users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  username VARCHAR(100) NOT NULL UNIQUE,
  phone VARCHAR(20) NULL,
  name VARCHAR(255) NOT NULL,
  role ENUM('admin', 'asha', 'doctor', 'anc') NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  worker_id VARCHAR(100) NULL,
  license_number VARCHAR(100) NULL,
  facility_code VARCHAR(100) NULL,
  status ENUM('active', 'disabled') NOT NULL DEFAULT 'active',
  must_change_password BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_users_role (role),
  INDEX idx_users_status (status),
  INDEX idx_users_phone (phone)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. Sessions Table (Server-Validated Stateful Sessions)
CREATE TABLE IF NOT EXISTS sessions (
  id INT AUTO_INCREMENT PRIMARY KEY,
  token_hash VARCHAR(64) NOT NULL UNIQUE,
  user_id INT NOT NULL,
  expires_at TIMESTAMP NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_sessions_token (token_hash),
  INDEX idx_sessions_expires (expires_at),
  CONSTRAINT fk_sessions_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. Login Attempts Table (Brute-Force & Rate Limiting Defense)
CREATE TABLE IF NOT EXISTS login_attempts (
  id INT AUTO_INCREMENT PRIMARY KEY,
  identifier VARCHAR(100) NOT NULL,
  ip_address VARCHAR(45) NULL,
  attempt_time TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  success BOOLEAN NOT NULL,
  INDEX idx_login_attempts_check (identifier, attempt_time)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 4. Mothers Table (Maternal Health Subjects)
CREATE TABLE IF NOT EXISTS mothers (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  age INT NOT NULL,
  husband_name VARCHAR(255) NULL,
  phone VARCHAR(50) NULL,
  alt_phone VARCHAR(50) NULL,
  address TEXT NULL,
  village VARCHAR(100) NULL,
  district VARCHAR(100) DEFAULT 'Bengaluru Rural',
  aadhaar VARCHAR(50) NULL,
  week INT NULL,
  gravida INT DEFAULT 1,
  lmp VARCHAR(50) NULL,
  existing_conditions TEXT NULL,
  risk_level ENUM('green', 'yellow', 'red') DEFAULT 'green',
  risk_score INT DEFAULT 10,
  blood_group VARCHAR(10) NULL,
  hb_level DOUBLE NULL,
  bp VARCHAR(50) NULL,
  weight DOUBLE NULL,
  glucose_level DOUBLE NULL,
  diabetes VARCHAR(50) DEFAULT 'No',
  allergies VARCHAR(255) DEFAULT 'None',
  prescriptions_text TEXT NULL,
  emergency_contact VARCHAR(255) NULL,
  nearest_hospital VARCHAR(255) NULL,
  assigned_doctor VARCHAR(255) NULL,
  assigned_doctor_id INT NULL,
  assigned_asha_id VARCHAR(100) NULL,
  assigned_asha_name VARCHAR(255) NULL,
  transport_available TINYINT(1) DEFAULT 1,
  next_anc VARCHAR(100) NULL,
  compliance_rate DOUBLE DEFAULT 100,
  ai_risk_explanation TEXT NULL,
  doctor_notes TEXT NULL,
  ring_connected TINYINT(1) DEFAULT 1,
  ring_battery INT DEFAULT 100,
  ring_signal VARCHAR(50) DEFAULT 'strong',
  last_sync VARCHAR(50) DEFAULT 'Just now',
  missed_checkins INT DEFAULT 0,
  missed_meds_count INT DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_mothers_risk (risk_level),
  INDEX idx_mothers_village (village),
  INDEX idx_mothers_doctor (assigned_doctor),
  INDEX idx_mothers_asha (assigned_asha_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 5. Appointments Table
CREATE TABLE IF NOT EXISTS appointments (
  id INT AUTO_INCREMENT PRIMARY KEY,
  mother_id INT NULL,
  mother_name VARCHAR(255) NOT NULL,
  date VARCHAR(50) NOT NULL,
  time VARCHAR(50) NOT NULL,
  type VARCHAR(100) NOT NULL,
  assigned_doctor VARCHAR(255) NULL,
  assigned_doctor_id INT NULL,
  assigned_asha_id VARCHAR(100) NULL,
  status ENUM('scheduled', 'completed', 'overdue', 'cancelled') DEFAULT 'scheduled',
  location VARCHAR(255) NULL,
  notes TEXT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_appointments_date (date),
  INDEX idx_appointments_status (status),
  CONSTRAINT fk_appointments_mother FOREIGN KEY (mother_id) REFERENCES mothers(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 6. Prescriptions Table
CREATE TABLE IF NOT EXISTS prescriptions (
  id INT AUTO_INCREMENT PRIMARY KEY,
  patient_id INT NULL,
  patient_name VARCHAR(255) NOT NULL,
  date VARCHAR(50) NOT NULL,
  diet_notes TEXT NULL,
  doctor_signature VARCHAR(255) NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_prescriptions_patient FOREIGN KEY (patient_id) REFERENCES mothers(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 7. Prescription Medicines Table
CREATE TABLE IF NOT EXISTS prescription_medicines (
  id INT AUTO_INCREMENT PRIMARY KEY,
  prescription_id INT NOT NULL,
  name VARCHAR(255) NOT NULL,
  dosage VARCHAR(100) NULL,
  duration VARCHAR(100) NULL,
  instructions TEXT NULL,
  CONSTRAINT fk_medicines_prescription FOREIGN KEY (prescription_id) REFERENCES prescriptions(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 8. Consultations Table
CREATE TABLE IF NOT EXISTS consultations (
  id INT AUTO_INCREMENT PRIMARY KEY,
  patient_id INT NULL,
  patient_name VARCHAR(255) NOT NULL,
  date VARCHAR(50) NOT NULL,
  notes TEXT NULL,
  language VARCHAR(20) DEFAULT 'en',
  voice_dictated TINYINT(1) DEFAULT 0,
  recommendations TEXT NULL,
  follow_up_weeks INT DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_consultations_patient FOREIGN KEY (patient_id) REFERENCES mothers(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 9. Lab Reports Table
CREATE TABLE IF NOT EXISTS reports (
  id INT AUTO_INCREMENT PRIMARY KEY,
  mother_id INT NULL,
  mother_name VARCHAR(255) NOT NULL,
  category ENUM('blood', 'scan', 'prescription') NULL,
  file_name VARCHAR(255) NULL,
  file_size VARCHAR(50) NULL,
  date VARCHAR(50) NOT NULL,
  verified TINYINT(1) DEFAULT 0,
  verified_by VARCHAR(255) NULL,
  notes TEXT NULL,
  status ENUM('pending', 'approved', 'rejected') DEFAULT 'pending',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_reports_mother FOREIGN KEY (mother_id) REFERENCES mothers(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 10. Referrals Table
CREATE TABLE IF NOT EXISTS referrals (
  id INT AUTO_INCREMENT PRIMARY KEY,
  mother_id INT NULL,
  mother_name VARCHAR(255) NOT NULL,
  reason TEXT NOT NULL,
  source_phc VARCHAR(255) NULL,
  target_hospital VARCHAR(255) NULL,
  doctor_in_charge VARCHAR(255) NULL,
  escort_asha VARCHAR(255) NULL,
  status ENUM('initiated', 'dispatched', 'en_route', 'admitted') DEFAULT 'initiated',
  eta_minutes INT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_referrals_status (status),
  CONSTRAINT fk_referrals_mother FOREIGN KEY (mother_id) REFERENCES mothers(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 11. Referral Logs Table
CREATE TABLE IF NOT EXISTS referral_logs (
  id INT AUTO_INCREMENT PRIMARY KEY,
  referral_id INT NOT NULL,
  time VARCHAR(50) NOT NULL,
  text TEXT NOT NULL,
  CONSTRAINT fk_logs_referral FOREIGN KEY (referral_id) REFERENCES referrals(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 12. Messages Table
CREATE TABLE IF NOT EXISTS messages (
  id INT AUTO_INCREMENT PRIMARY KEY,
  sender_type VARCHAR(50) NOT NULL,
  sender_id VARCHAR(100) NULL,
  recipient_id VARCHAR(100) NULL,
  recipient_name VARCHAR(255) NULL,
  recipient_type VARCHAR(50) NULL,
  content TEXT NOT NULL,
  `read` TINYINT(1) DEFAULT 0,
  module VARCHAR(50) DEFAULT 'general',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_messages_module (module)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 13. Daily Check-ins (Mother)
CREATE TABLE IF NOT EXISTS check_ins (
  id INT AUTO_INCREMENT PRIMARY KEY,
  mother_id INT NULL,
  answers TEXT NOT NULL,
  alerts TEXT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_checkins_mother FOREIGN KEY (mother_id) REFERENCES mothers(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 14. Journal Entries (Mother)
CREATE TABLE IF NOT EXISTS journal_entries (
  id INT AUTO_INCREMENT PRIMARY KEY,
  mother_id INT NULL,
  date VARCHAR(50) NOT NULL,
  mood VARCHAR(50) NULL,
  text TEXT NOT NULL,
  symptoms TEXT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_journal_mother FOREIGN KEY (mother_id) REFERENCES mothers(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- 15. Doctors Table (Seeded OB-GYN & Maternity Specialists)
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
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 16. Discovered Nearby Maternity Hospitals per Mother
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
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 17. Doctor Assignments & Clinical Referral Status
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
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 18. Longitudinal Maternal Vitals History
CREATE TABLE IF NOT EXISTS mother_vitals_history (
  id INT AUTO_INCREMENT PRIMARY KEY,
  mother_id INT NOT NULL,
  recorded_date VARCHAR(20) NOT NULL,
  gestational_week INT NOT NULL,
  systolic INT NOT NULL,
  diastolic INT NOT NULL,
  hb_level DOUBLE NULL,
  weight DOUBLE NULL,
  fhr INT NULL,
  spo2 INT DEFAULT 98,
  glucose DOUBLE NULL,
  source ENUM('baseline', 'home_visit', 'consultation', 'seeded_history') DEFAULT 'baseline',
  notes TEXT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_mvh_mother (mother_id, gestational_week),
  CONSTRAINT fk_mvh_mother FOREIGN KEY (mother_id) REFERENCES mothers(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 19. Structured ANC Checkups & Clinical Screenings
CREATE TABLE IF NOT EXISTS anc_checkups (
  id INT AUTO_INCREMENT PRIMARY KEY,
  mother_id INT NOT NULL,
  visit_number INT NOT NULL DEFAULT 1,
  visit_stage ENUM('ANC-1 (<=12 wks)', 'ANC-2 (14-26 wks)', 'ANC-3 (28-34 wks)', 'ANC-4 (36-40 wks)', 'Follow-up / PMSMA') NOT NULL DEFAULT 'ANC-1 (<=12 wks)',
  checkup_date VARCHAR(20) NOT NULL,
  gestational_week INT NOT NULL,
  mcp_card_issued TINYINT(1) DEFAULT 1,
  weight_kg DOUBLE NULL,
  height_cm DOUBLE NULL,
  bmi DOUBLE NULL,
  bp_systolic INT NOT NULL DEFAULT 120,
  bp_diastolic INT NOT NULL DEFAULT 80,
  pallor ENUM('None', 'Mild', 'Moderate', 'Severe') DEFAULT 'None',
  pedal_edema TINYINT(1) DEFAULT 0,
  fundal_height_cm DOUBLE NULL,
  fetal_heart_rate INT NULL,
  fetal_movements ENUM('Not Felt Yet', 'Active', 'Reduced', 'Absent') DEFAULT 'Active',
  hb_level DOUBLE NULL,
  urine_protein ENUM('Negative', 'Trace', '+1', '+2', '+3') DEFAULT 'Negative',
  urine_sugar ENUM('Negative', 'Trace', '+1', '+2') DEFAULT 'Negative',
  blood_glucose DOUBLE NULL,
  blood_group_rh VARCHAR(15) NULL,
  hiv_status ENUM('Non-Reactive', 'Reactive', 'Pending') DEFAULT 'Pending',
  vdrl_status ENUM('Non-Reactive', 'Reactive', 'Pending') DEFAULT 'Pending',
  hbsag_status ENUM('Negative', 'Positive', 'Pending') DEFAULT 'Pending',
  td_dose_given ENUM('None', 'TT-1', 'TT-2', 'Booster') DEFAULT 'None',
  ifa_tablets_given INT DEFAULT 0,
  calcium_tablets_given INT DEFAULT 0,
  danger_signs_counseled TINYINT(1) DEFAULT 1,
  birth_plan_ready TINYINT(1) DEFAULT 0,
  high_risk_detected TINYINT(1) DEFAULT 0,
  high_risk_reasons TEXT NULL,
  recorded_by VARCHAR(255) DEFAULT 'ANC Clinic',
  notes TEXT NULL,
  next_anc_date VARCHAR(20) NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_ac_mother (mother_id),
  INDEX idx_ac_date (checkup_date),
  CONSTRAINT fk_ac_mother FOREIGN KEY (mother_id) REFERENCES mothers(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 20. Daily Care Habits & Fire Streak Calendar (Mother's Companion Module)
CREATE TABLE IF NOT EXISTS mother_daily_habits (
  id INT AUTO_INCREMENT PRIMARY KEY,
  mother_id INT NOT NULL,
  habit_date VARCHAR(10) NOT NULL,
  ifa_taken TINYINT(1) NOT NULL DEFAULT 0,
  hydration_done TINYINT(1) NOT NULL DEFAULT 0,
  walk_done TINYINT(1) NOT NULL DEFAULT 0,
  custom_habit_text VARCHAR(255) NULL,
  custom_habit_done TINYINT(1) NOT NULL DEFAULT 0,
  completed_count INT NOT NULL DEFAULT 0,
  streak_qualified TINYINT(1) NOT NULL DEFAULT 0,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uniq_mother_habit_date (mother_id, habit_date),
  INDEX idx_mdh_mother_date (mother_id, habit_date),
  CONSTRAINT fk_mdh_mother FOREIGN KEY (mother_id) REFERENCES mothers(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 21. Persistent Neural Translation Cache (English -> Regional Indic Languages)
CREATE TABLE IF NOT EXISTS translation_cache (
  id INT AUTO_INCREMENT PRIMARY KEY,
  source_hash VARCHAR(64) NOT NULL,
  source_lang VARCHAR(10) NOT NULL DEFAULT 'en',
  target_lang VARCHAR(10) NOT NULL,
  source_text MEDIUMTEXT NOT NULL,
  translated_text MEDIUMTEXT NOT NULL,
  provider VARCHAR(50) DEFAULT 'mymemory',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uniq_trans_pair (source_hash, source_lang, target_lang),
  INDEX idx_trans_lang (target_lang)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Note: mothers & anc_checkups also carry symptom/RAG fields added via scripts/migrate-hybrid-rag.js:
-- mothers.danger_signs, mothers.symptom_notes, mothers.previous_complications,
-- mothers.ifa_adherence, mothers.labs_pending, mothers.risk_breakdown_json, mothers.rag_assessment_json
-- anc_checkups.danger_signs, anc_checkups.symptom_notes
