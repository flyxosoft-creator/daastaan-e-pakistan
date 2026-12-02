'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { BookOpen, Plus, Trash2, CheckCircle2, AlertCircle } from 'lucide-react';

export default function ContentManagementPage() {
  const [tab, setTab] = useState<'BLOG' | 'FAQ'>('BLOG');
  const [posts, setPosts] = useState<any[]>([]);
  const [faqs, setFaqs] = useState<any[]>([]);
  const [error, setError] = useState<string | null>(null);

  // Blog form
  const [title, setTitle] = useState('');
  const [slug, setSlug] = useState('');
  const [category, setCategory] = useState('Heritage');
  const [excerpt, setExcerpt] = useState('');
  const [content, setContent] = useState('');

  // FAQ form
  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState('');
  const [faqCategory, setFaqCategory] = useState('Safety & Bookings');

  const loadContent = useCallback(async () => {
    setError(null);
    try {
      const [bRes, fRes] = await Promise.all([
        fetch('/api/content/blog', { cache: 'no-store' }),
        fetch('/api/content/faq', { cache: 'no-store' }),
      ]);
      if (bRes.ok) setPosts(await bRes.json());
      if (fRes.ok) setFaqs(await fRes.json());
    } catch {
      setError('Unable to load content items.');
    }
  }, []);

  useEffect(() => {
    loadContent();
  }, [loadContent]);

  const handleCreatePost = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/content/blog', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title,
        slug: slug || title.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
        category,
        excerpt,
        content,
        isPublished: true,
      }),
    });
    if (!res.ok) {
      const j = await res.json().catch(() => ({}));
      setError(j?.message || 'Failed to publish article');
      return;
    }
    setTitle('');
    setSlug('');
    setExcerpt('');
    setContent('');
    await loadContent();
  };

  const handleCreateFaq = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/content/faq', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        question,
        answer,
        category: faqCategory,
        isActive: true,
      }),
    });
    if (res.ok) {
      setQuestion('');
      setAnswer('');
      await loadContent();
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-2xl sm:text-3xl font-bold text-[#123C2D]">
            Editorial Stories &amp; FAQ CMS
          </h1>
          <p className="text-xs text-gray-500 mt-1">
            Publish cultural stories and manage customer FAQs in PostgreSQL
          </p>
        </div>

        <div className="inline-flex rounded-xl border border-gray-200 bg-white p-1 text-xs font-bold">
          <button
            type="button"
            onClick={() => setTab('BLOG')}
            className={`px-4 py-1.5 rounded-lg cursor-pointer ${
              tab === 'BLOG' ? 'bg-[#123C2D] text-white' : 'text-gray-600'
            }`}
          >
            Blog Stories ({posts.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('FAQ')}
            className={`px-4 py-1.5 rounded-lg cursor-pointer ${
              tab === 'FAQ' ? 'bg-[#123C2D] text-white' : 'text-gray-600'
            }`}
          >
            FAQs ({faqs.length})
          </button>
        </div>
      </div>

      {error && (
        <div className="flex items-center gap-2 p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {tab === 'BLOG' ? (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 text-xs">
          <form
            onSubmit={handleCreatePost}
            className="bg-white rounded-2xl p-6 border border-gray-200 shadow-sm space-y-3"
          >
            <h2 className="font-serif text-base font-bold text-[#123C2D] flex items-center gap-2">
              <Plus className="w-4 h-4 text-[#B99550]" /> New Story
            </h2>
            <input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Article Title"
              className="w-full border border-gray-300 rounded-lg px-3 py-2"
            />
            <input
              value={slug}
              onChange={(e) => setSlug(e.target.value)}
              placeholder="URL Slug (auto if blank)"
              className="w-full border border-gray-300 rounded-lg px-3 py-2 font-mono"
            />
            <input
              required
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              placeholder="Category"
              className="w-full border border-gray-300 rounded-lg px-3 py-2"
            />
            <input
              required
              value={excerpt}
              onChange={(e) => setExcerpt(e.target.value)}
              placeholder="Short summary..."
              className="w-full border border-gray-300 rounded-lg px-3 py-2"
            />
            <textarea
              required
              rows={4}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Markdown / article body..."
              className="w-full border border-gray-300 rounded-lg px-3 py-2"
            />
            <button
              type="submit"
              className="w-full py-2.5 bg-[#123C2D] text-[#FAF6ED] font-bold rounded-xl cursor-pointer"
            >
              Publish Story
            </button>
          </form>

          <div className="lg:col-span-2 bg-white rounded-2xl border border-gray-200 shadow-sm divide-y divide-gray-100">
            {posts.map((p) => (
              <div key={p.id} className="p-5 flex items-center justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2">
                    <BookOpen className="w-4 h-4 text-[#B99550]" />
                    <span className="font-bold text-[#123C2D] text-sm">{p.title}</span>
                    {p.isPublished && (
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                    )}
                  </div>
                  <p className="text-gray-500 mt-1">{p.excerpt}</p>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    await fetch(`/api/content/blog/${encodeURIComponent(p.id)}`, {
                      method: 'DELETE',
                    });
                    await loadContent();
                  }}
                  className="text-red-500 hover:text-red-700 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
            {posts.length === 0 && (
              <p className="p-8 text-center text-gray-400">No stories published yet.</p>
            )}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 text-xs">
          <form
            onSubmit={handleCreateFaq}
            className="bg-white rounded-2xl p-6 border border-gray-200 shadow-sm space-y-3"
          >
            <h2 className="font-serif text-base font-bold text-[#123C2D]">New FAQ Entry</h2>
            <input
              required
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="Question"
              className="w-full border border-gray-300 rounded-lg px-3 py-2"
            />
            <input
              required
              value={faqCategory}
              onChange={(e) => setFaqCategory(e.target.value)}
              placeholder="Category"
              className="w-full border border-gray-300 rounded-lg px-3 py-2"
            />
            <textarea
              required
              rows={4}
              value={answer}
              onChange={(e) => setAnswer(e.target.value)}
              placeholder="Detailed answer..."
              className="w-full border border-gray-300 rounded-lg px-3 py-2"
            />
            <button
              type="submit"
              className="w-full py-2.5 bg-[#123C2D] text-[#FAF6ED] font-bold rounded-xl cursor-pointer"
            >
              Add FAQ
            </button>
          </form>

          <div className="lg:col-span-2 bg-white rounded-2xl border border-gray-200 shadow-sm divide-y divide-gray-100">
            {faqs.map((f) => (
              <div key={f.id} className="p-5 flex items-start justify-between gap-4">
                <div>
                  <span className="text-[10px] font-bold uppercase text-[#B99550]">
                    {f.category}
                  </span>
                  <h4 className="font-bold text-[#123C2D] text-sm">{f.question}</h4>
                  <p className="text-gray-600 mt-1">{f.answer}</p>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    await fetch(`/api/content/faq/${encodeURIComponent(f.id)}`, {
                      method: 'DELETE',
                    });
                    await loadContent();
                  }}
                  className="text-red-500 hover:text-red-700 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
            {faqs.length === 0 && (
              <p className="p-8 text-center text-gray-400">No FAQs configured yet.</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
