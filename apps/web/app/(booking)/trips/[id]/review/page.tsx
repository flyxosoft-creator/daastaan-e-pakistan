'use client';

import React, { use, useEffect, useState } from 'react';
import Link from 'next/link';
import { Header } from '@/components/layout/header';
import { Footer } from '@/components/layout/footer';
import { useAuth } from '@/lib/auth-context';
import {
  Star,
  CheckCircle2,
  ArrowRight,
  Plus,
  X,
  AlertCircle,
} from 'lucide-react';

export default function SubmitTripReviewPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const resolvedParams = use(params);
  const tripId = resolvedParams.id;
  const { apiToken } = useAuth();

  const [booking, setBooking] = useState<any>(null);
  const [rating, setRating] = useState(5);
  const [hoverRating, setHoverRating] = useState<number | null>(null);
  const [reviewTitle, setReviewTitle] = useState('');
  const [reviewContent, setReviewContent] = useState('');
  const [photoUrlInput, setPhotoUrlInput] = useState('');
  const [uploadedPhotos, setUploadedPhotos] = useState<string[]>([]);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!apiToken) return;
    fetch(`/api/bookings/${encodeURIComponent(tripId)}`, {
      headers: { Authorization: `Bearer ${apiToken}` },
      cache: 'no-store',
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data) setBooking(data);
      })
      .catch(() => {});
  }, [tripId, apiToken]);

  const handleAddPhotoUrl = () => {
    const clean = photoUrlInput.trim();
    if (!clean || uploadedPhotos.length >= 5) return;
    setUploadedPhotos((prev) => [...prev, clean]);
    setPhotoUrlInput('');
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || uploadedPhotos.length >= 5) return;
    if (!apiToken) {
      setError('Please sign in first to upload trip photos.');
      return;
    }
    setUploadingPhoto(true);
    setError(null);
    try {
      const formData = new FormData();
      formData.append('file', file);
      const res = await fetch('/api/media/upload', {
        method: 'POST',
        headers: { Authorization: `Bearer ${apiToken}` },
        body: formData,
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json?.url) {
        throw new Error(json?.message || json?.error || 'Image upload failed');
      }
      setUploadedPhotos((prev) => [...prev, json.url]);
    } catch (err: any) {
      setError(err?.message || 'Unable to upload photo');
    } finally {
      setUploadingPhoto(false);
      e.target.value = '';
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!apiToken) {
      setError('Please sign in first to submit a verified review.');
      return;
    }
    setIsSubmitting(true);
    setError(null);
    try {
      const res = await fetch('/api/reviews', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiToken}`,
        },
        body: JSON.stringify({
          bookingId: tripId,
          rating,
          title: reviewTitle.trim() || undefined,
          body: reviewContent.trim(),
          photos: uploadedPhotos,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(json?.message || json?.error || 'Could not submit review');
      }
      setIsSubmitted(true);
    } catch (err: any) {
      setError(err?.message || 'Review submission error');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isSubmitted) {
    return (
      <div className="min-h-screen flex flex-col bg-[#FAF6ED]">
        <Header />
        <main className="flex-1 max-w-xl w-full mx-auto px-4 py-32 text-center space-y-6">
          <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto">
            <CheckCircle2 className="w-8 h-8 text-emerald-700" />
          </div>
          <div className="space-y-2">
            <h1 className="font-serif text-2xl sm:text-3xl font-bold text-[#123C2D]">
              Shukriya! Your Review Has Been Submitted
            </h1>
            <p className="text-xs text-gray-600">
              Your verified review is queued for moderation before publishing live on the package page.
            </p>
          </div>
          <Link
            href="/explore"
            className="inline-block px-6 py-2.5 rounded-xl bg-[#123C2D] text-white text-xs font-bold hover:bg-[#1a5540] transition"
          >
            Explore More Experiences
          </Link>
        </main>
        <Footer />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF6ED]">
      <Header />

      <main className="flex-1 max-w-2xl w-full mx-auto px-4 sm:px-6 py-28 space-y-6">
        <div>
          <span className="text-xs font-mono font-bold text-[#B99550]">{tripId}</span>
          <h1 className="font-serif text-2xl sm:text-3xl font-bold text-[#123C2D]">
            Share Your Journey Experience
          </h1>
          <p className="text-xs text-gray-500 mt-1">
            {booking?.package?.title || 'Completed Experience'} • Guide:{' '}
            {booking?.guide?.name || 'Verified Storyteller'}
          </p>
        </div>

        {error && (
          <div className="flex items-center gap-2 p-4 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form
          onSubmit={handleSubmit}
          className="bg-white rounded-2xl p-6 sm:p-8 border border-gray-200 shadow-xs space-y-6"
        >
          <div className="space-y-2 text-center pb-4 border-b border-gray-100">
            <label className="text-xs font-bold uppercase tracking-wider text-gray-600 block">
              Overall Experience Rating
            </label>
            <div className="flex justify-center gap-2">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  type="button"
                  key={star}
                  onClick={() => setRating(star)}
                  onMouseEnter={() => setHoverRating(star)}
                  onMouseLeave={() => setHoverRating(null)}
                  className="p-1 focus:outline-none transition-transform hover:scale-110 cursor-pointer"
                >
                  <Star
                    className={`w-8 h-8 ${
                      star <= (hoverRating ?? rating)
                        ? 'text-[#B99550] fill-[#B99550]'
                        : 'text-gray-300'
                    }`}
                  />
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold uppercase tracking-wider text-gray-700 block">
              Headline
            </label>
            <input
              type="text"
              maxLength={80}
              value={reviewTitle}
              onChange={(e) => setReviewTitle(e.target.value)}
              placeholder="e.g. Unforgettable evening walk through Wazir Khan Mosque"
              className="w-full text-xs border border-gray-300 rounded-xl px-4 py-3 bg-gray-50/50"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold uppercase tracking-wider text-gray-700 block">
              Your Detailed Experience *
            </label>
            <textarea
              required
              minLength={10}
              rows={4}
              value={reviewContent}
              onChange={(e) => setReviewContent(e.target.value)}
              placeholder="Share what stood out — the storytelling, route safety, and cultural moments..."
              className="w-full text-xs border border-gray-300 rounded-xl p-4 bg-gray-50/50"
            />
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold uppercase tracking-wider text-gray-700 block">
                Photo URLs (Up to 5, optional)
              </label>
              <span className="text-[10px] text-gray-400">{uploadedPhotos.length} / 5</span>
            </div>
            <div className="flex flex-col sm:flex-row gap-2">
              <label className="px-3.5 py-2 rounded-xl border border-[#B99550]/50 bg-[#FAF6ED] text-[#123C2D] text-xs font-bold cursor-pointer inline-flex items-center justify-center shrink-0">
                <span>{uploadingPhoto ? 'Uploading...' : 'Upload Image File'}</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  disabled={uploadingPhoto || uploadedPhotos.length >= 5}
                  onChange={handleFileUpload}
                  className="hidden"
                />
              </label>
              <input
                type="url"
                value={photoUrlInput}
                onChange={(e) => setPhotoUrlInput(e.target.value)}
                placeholder="Or paste image URL https://..."
                className="flex-1 text-xs border border-gray-300 rounded-xl px-3 py-2"
              />
              <button
                type="button"
                onClick={handleAddPhotoUrl}
                disabled={uploadedPhotos.length >= 5}
                className="px-3 py-2 rounded-xl bg-gray-100 text-xs font-bold flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Add
              </button>
            </div>
            {uploadedPhotos.length > 0 && (
              <div className="flex flex-wrap gap-3 pt-2">
                {uploadedPhotos.map((url, idx) => (
                  <div
                    key={idx}
                    className="relative w-20 h-20 rounded-xl overflow-hidden border border-gray-200"
                  >
                    <img src={url} alt="Uploaded review" className="w-full h-full object-cover" />
                    <button
                      type="button"
                      onClick={() =>
                        setUploadedPhotos((prev) => prev.filter((_, i) => i !== idx))
                      }
                      className="absolute top-1 right-1 p-0.5 rounded-full bg-black/60 text-white cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full py-3.5 rounded-xl bg-[#123C2D] hover:bg-[#1a5540] text-white text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-2 shadow-lg cursor-pointer disabled:opacity-50"
          >
            <span>
              {isSubmitting ? 'Submitting Verified Review...' : 'Submit Verified Review'}
            </span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>
      </main>

      <Footer />
    </div>
  );
}
