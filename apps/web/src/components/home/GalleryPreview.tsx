"use client";

import React, { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { SectionHeading } from "@/components/shared/SectionHeading";
import { Button } from "@/components/shared/Button";
import { galleryItems, GalleryItem } from "@/data/gallery";
import { Eye, X } from "lucide-react";

export function GalleryPreview() {
  const [activePhoto, setActivePhoto] = useState<GalleryItem | null>(null);

  // Take first 6 curated images for the preview
  const previewItems = galleryItems.slice(0, 6);

  return (
    <section className="py-24 md:py-32 bg-spiritual-ivory px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto">
        <SectionHeading
          badge="Visual Journey"
          title="Moments at Gurusthan"
          subtitle="Glimpses of Stillness & Seva"
          description="Photographic glimpses of pyramid meditation, the timeless beauty of Arunachala, loving food service, and peaceful gatherings."
        />

        {/* Responsive Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 mb-14">
          {previewItems.map((item) => (
            <div
              key={item.id}
              onClick={() => setActivePhoto(item)}
              className="group relative h-72 sm:h-80 rounded-sm overflow-hidden border border-spiritual-gold/25 shadow-sm hover:shadow-sacred cursor-pointer"
            >
              <Image
                src={item.image}
                alt={item.title}
                fill
                className="object-cover img-zoom transition-transform duration-700"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-spiritual-charcoal/85 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex flex-col justify-end p-6 text-spiritual-ivory">
                <span className="text-[10px] uppercase tracking-widest text-spiritual-gold block mb-1">
                  {item.categoryLabel}
                </span>
                <h4 className="text-lg font-serif mb-1 leading-snug">{item.title}</h4>
                <p className="text-xs text-spiritual-sand/80 font-light line-clamp-2">
                  {item.caption}
                </p>
                <div className="mt-3 flex items-center gap-1.5 text-xs text-spiritual-goldLight font-medium">
                  <Eye className="w-3.5 h-3.5" />
                  <span>Enlarge Photo</span>
                </div>
              </div>
            </div>
          ))}
        </div>

        <div className="text-center">
          <Button href="/gallery" variant="primary" size="lg">
            Explore Full Gallery
          </Button>
        </div>
      </div>

      {/* Lightbox Modal */}
      {activePhoto && (
        <div
          className="fixed inset-0 z-50 bg-spiritual-charcoal/95 backdrop-blur-md flex items-center justify-center p-4 sm:p-8"
          onClick={() => setActivePhoto(null)}
        >
          <button
            onClick={() => setActivePhoto(null)}
            className="absolute top-6 right-6 text-spiritual-ivory hover:text-spiritual-gold transition-colors p-2 z-10"
            aria-label="Close lightbox"
          >
            <X className="w-7 h-7" />
          </button>

          <div
            className="relative max-w-4xl w-full max-h-[85vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="relative w-full h-[60vh] sm:h-[70vh] rounded-sm overflow-hidden border border-spiritual-gold/40">
              <Image
                src={activePhoto.image}
                alt={activePhoto.title}
                fill
                className="object-contain"
              />
            </div>
            <div className="pt-4 text-center text-spiritual-ivory">
              <span className="text-xs uppercase tracking-widest text-spiritual-gold block mb-1">
                {activePhoto.categoryLabel}
              </span>
              <h3 className="text-xl font-serif text-spiritual-ivory">{activePhoto.title}</h3>
              <p className="text-xs sm:text-sm text-spiritual-sand font-light mt-1">
                {activePhoto.caption}
              </p>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
