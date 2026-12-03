'use client';

import React, { useState } from 'react';
import {
  BookOpen,
  ExternalLink,
  X,
  Stethoscope,
  Clock,
  CheckCircle2,
  Sparkles,
} from 'lucide-react';
import {
  DOCTOR_ARTICLES,
  TRUSTED_EXTERNAL_RESOURCES,
  DoctorArticle,
} from '../content';
import { useLiveTranslation } from '@/components/LiveTranslationContext';

export default function DoctorsCornerSection({ week }: { week: number }) {
  const { tr } = useLiveTranslation();
  const [trimesterFilter, setTrimesterFilter] = useState<string>('All');
  const [activeArticle, setActiveArticle] = useState<DoctorArticle | null>(null);

  const recommendedLabel =
    week <= 13 ? '1st Trimester' : week <= 27 ? '2nd Trimester' : '3rd Trimester';

  const filteredArticles = DOCTOR_ARTICLES.filter((a) => {
    if (trimesterFilter === 'All') return true;
    return a.trimester === trimesterFilter || a.trimester === 'All Trimesters';
  });

  return (
    <section
      id="doctors-corner"
      className="bg-white/95 rounded-3xl border border-[#C8877A]/20 shadow-sm overflow-hidden"
    >
      {/* Header */}
      <div className="bg-gradient-to-r from-[#FAF0F5] via-[#FDF2F0] to-[#FEFAF8] px-6 py-5 border-b border-[#C8877A]/15 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#9E5D52]">
            <Stethoscope className="w-4 h-4" />
            <span>{tr("Doctor's Corner & Pregnancy Guide")}</span>
          </div>
          <h2 className="font-serif text-xl sm:text-2xl font-semibold text-[#2A1525] mt-1">
            {tr('Warm, Doctor-Written Guidance for Every Stage')}
          </h2>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {['All', '1st Trimester', '2nd Trimester', '3rd Trimester'].map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setTrimesterFilter(tab)}
              className={`text-[11px] font-semibold px-3 py-1.5 rounded-full border transition-all cursor-pointer ${
                trimesterFilter === tab
                  ? 'bg-[#2A1525] text-white border-[#2A1525]'
                  : 'bg-white text-[#8A7A82] hover:text-[#2A1525] border-[#C8877A]/20'
              }`}
            >
              {tr(tab)}
              {tab === recommendedLabel ? ` • ${tr('For You')}` : ''}
            </button>
          ))}
        </div>
      </div>

      <div className="p-6 space-y-8">
        {/* Editorial Article Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredArticles.map((article) => {
            const isStageMatch =
              article.trimester === recommendedLabel || article.trimester === 'All Trimesters';
            return (
              <article
                key={article.id}
                onClick={() => setActiveArticle(article)}
                className="group bg-[#FEFAF8] hover:bg-white rounded-2xl border border-[#C8877A]/15 hover:border-[#C8877A] p-5 flex flex-col justify-between transition-all hover:shadow-md cursor-pointer"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2 text-[10px] font-mono">
                    <span
                      className={`px-2 py-0.5 rounded-full font-semibold ${
                        isStageMatch
                          ? 'bg-[#F5E8E6] text-[#9E5D52]'
                          : 'bg-white text-[#8A7A82] border border-[#C8877A]/15'
                      }`}
                    >
                      {tr(article.trimester)}
                    </span>
                    <span className="inline-flex items-center gap-1 text-[#8A7A82]">
                      <Clock className="w-3 h-3" /> {tr(article.readTime)}
                    </span>
                  </div>

                  <h3 className="font-serif text-base font-semibold text-[#2A1525] group-hover:text-[#9E5D52] transition-colors leading-snug">
                    {tr(article.title)}
                  </h3>

                  <p className="text-xs text-[#8A7A82] leading-relaxed">{tr(article.summary)}</p>
                </div>

                <div className="mt-4 pt-3 border-t border-[#C8877A]/10 flex items-center justify-between">
                  <div>
                    <p className="text-[11px] font-semibold text-[#2A1525]">{article.author}</p>
                    <p className="text-[10px] text-[#8A7A82]">{tr(article.authorRole)}</p>
                  </div>
                  <span className="text-[11px] font-bold text-[#9E5D52] inline-flex items-center gap-1 shrink-0">
                    <BookOpen className="w-3.5 h-3.5" /> {tr('Read')}
                  </span>
                </div>
              </article>
            );
          })}
        </div>

        {/* Trusted External Reading Links */}
        <div className="space-y-3 pt-2 border-t border-[#C8877A]/15">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[#C8877A]" />
            <h3 className="font-serif text-lg font-semibold text-[#2A1525]">
              {tr('Trusted Global & National Maternal Reading Links')}
            </h3>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {TRUSTED_EXTERNAL_RESOURCES.map((res) => (
              <a
                key={res.id}
                href={res.url}
                target="_blank"
                rel="noopener noreferrer"
                className="group bg-[#FEFAF8] hover:bg-[#FDF2F0]/60 border border-[#C8877A]/15 hover:border-[#C8877A]/50 rounded-2xl p-4 flex items-start justify-between gap-3 transition-all"
              >
                <div className="space-y-1">
                  <span className="text-[10px] font-mono font-bold uppercase text-[#9E5D52]">
                    {res.source}
                  </span>
                  <h4 className="text-sm font-semibold text-[#2A1525] group-hover:text-[#9E5D52] transition-colors">
                    {tr(res.title)}
                  </h4>
                  <p className="text-xs text-[#8A7A82] leading-relaxed">{tr(res.summary)}</p>
                </div>
                <ExternalLink className="w-4 h-4 text-[#C8877A] shrink-0 mt-1 group-hover:translate-x-0.5 transition-transform" />
              </a>
            ))}
          </div>
        </div>
      </div>

      {/* Article Reader Modal */}
      {activeArticle && (
        <div className="fixed inset-0 z-50 bg-[#2A1525]/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#FEFAF8] border border-[#C8877A]/25 rounded-3xl max-w-2xl w-full max-h-[88vh] overflow-y-auto shadow-2xl">
            <div className="sticky top-0 bg-[#FEFAF8]/95 backdrop-blur px-6 py-4 border-b border-[#C8877A]/15 flex items-start justify-between gap-4">
              <div>
                <span className="text-[10px] font-mono font-bold uppercase px-2.5 py-0.5 rounded-full bg-[#F5E8E6] text-[#9E5D52]">
                  {tr(activeArticle.trimester)} • {tr(activeArticle.readTime)}
                </span>
                <h3 className="font-serif text-xl sm:text-2xl font-semibold text-[#2A1525] mt-2 leading-snug">
                  {tr(activeArticle.title)}
                </h3>
                <p className="text-xs text-[#8A7A82] mt-1">
                  {tr('By')} <strong className="text-[#2A1525]">{activeArticle.author}</strong> — {tr(activeArticle.authorRole)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveArticle(null)}
                aria-label="Close article"
                className="p-2 rounded-xl bg-white border border-[#C8877A]/20 text-[#2A1525] hover:bg-[#F5E8E6] cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-5">
              <div className="bg-white border border-[#C8877A]/20 rounded-2xl p-4 space-y-2">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#9E5D52]">
                  {tr('Key Doctor Takeaways')}
                </p>
                <ul className="space-y-1.5">
                  {activeArticle.takeaways.map((item, idx) => (
                    <li key={idx} className="flex items-start gap-2 text-xs text-[#2A1525]">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                      <span>{tr(item)}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {activeArticle.sections.map((sec, idx) => (
                <div key={idx} className="space-y-1.5">
                  <h4 className="font-serif text-lg font-semibold text-[#2A1525]">{tr(sec.heading)}</h4>
                  <p className="text-sm text-[#2A1525]/85 leading-relaxed">{tr(sec.body)}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
