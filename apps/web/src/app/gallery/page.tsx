"use client";

import React, { useState } from "react";
import Image from "next/image";
import { PageHero } from "@/components/shared/PageHero";
import { SectionHeading } from "@/components/shared/SectionHeading";
import { galleryCategories, galleryItems, GalleryItem } from "@/data/gallery";
import { Eye, X, Filter } from "lucide-react";

export default function GalleryPage() {
  const [activeCategory, setActiveCategory] = useState("all");
  const [activePhoto, setActivePhoto] = useState<GalleryItem | null>(null);

  const filteredItems =
    activeCategory === "all"
      ? galleryItems
      : galleryItems.filter((item) => item.category === activeCategory);

  return (
    <>
      <PageHero
        badge="Visual Glimpses"
        title="Sanctuary Gallery"
        subtitle="Moments of Stillness & Sacred Grace"
        description="A visual collection of meditation gatherings, pyramid architecture, loving Guruprasadam annadanam, and the timeless presence of Mount Arunachala."
        image="https://images.unsplash.com/photo-1544717305-2782549b5136?auto=format&fit=crop&w=2000&q=85"
      />

      <section className="py-24 bg-spiritual-ivory px-4 sm:px-6 lg:px-8 min-h-[60vh]">
        <div className="max-w-7xl mx-auto">
          {/* CATEGORY FILTER TABS */}
          <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-3 mb-16">
            {galleryCategories.map((cat) => {
              const isActive = activeCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  onClick={() => setActiveCategory(cat.id)}
                  className={`px-4 sm:px-5 py-2 text-xs uppercase tracking-widest font-medium rounded-full transition-all duration-300 cursor-pointer ${
                    isActive
                      ? "bg-spiritual-earth text-spiritual-ivory shadow-sacred scale-105"
                      : "bg-spiritual-mist text-spiritual-earth/80 hover:bg-spiritual-sand/60 hover:text-spiritual-earth border border-spiritual-gold/20"
                  }`}
                >
                  {cat.label}
                </button>
              );
            })}
          </div>

          {/* EDITORIAL GALLERY GRID */}
          {filteredItems.length === 0 ? (
            <div className="bg-white border border-spiritual-gold/25 rounded-sm p-12 text-center shadow-sacred max-w-md mx-auto">
              <Filter className="w-8 h-8 text-spiritual-gold mx-auto mb-3" />
              <h3 className="text-lg font-serif text-spiritual-earth mb-1">No Photos in This Category</h3>
              <p className="text-xs text-spiritual-earth/70 mb-4">
                Please choose another category or view all sanctuary photos.
              </p>
              <button
                onClick={() => setActiveCategory("all")}
                className="px-4 py-2 bg-spiritual-earth text-spiritual-ivory text-xs uppercase tracking-wider rounded hover:bg-spiritual-charcoal transition cursor-pointer"
              >
                Show All Photos
              </button>
            </div>
          ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredItems.map((item) => (
              <div
                key={item.id}
                onClick={() => setActivePhoto(item)}
                className="group relative h-80 sm:h-96 rounded-sm overflow-hidden border border-spiritual-gold/25 shadow-sm hover:shadow-sacred-lg cursor-pointer bg-spiritual-charcoal/20"
              >
                <Image
                  src={item.image}
                  alt={item.title}
                  fill
                  className="object-cover img-zoom transition-transform duration-700"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-spiritual-charcoal/85 via-spiritual-charcoal/30 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex flex-col justify-end p-6 text-spiritual-ivory">
                  <span className="text-[10px] uppercase tracking-widest text-spiritual-gold font-semibold block mb-1">
                    {item.categoryLabel}
                  </span>
                  <h3 className="text-xl font-serif text-spiritual-ivory mb-1 font-normal leading-snug">
                    {item.title}
                  </h3>
                  <p className="text-xs text-spiritual-sand/85 font-light line-clamp-2">
                    {item.caption}
                  </p>
                  <div className="mt-3 flex items-center gap-1.5 text-xs text-spiritual-goldLight font-medium">
                    <Eye className="w-4 h-4" />
                    <span>View Lightbox</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
          )}
        </div>
      </section>

      {/* LIGHTBOX MODAL */}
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
            <X className="w-8 h-8" />
          </button>

          <div
            className="relative max-w-5xl w-full max-h-[90vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="relative w-full h-[65vh] sm:h-[75vh] rounded-sm overflow-hidden border border-spiritual-gold/40 shadow-sacred-lg">
              <Image
                src={activePhoto.image}
                alt={activePhoto.title}
                fill
                className="object-contain"
                priority
              />
            </div>
            <div className="pt-4 text-center text-spiritual-ivory">
              <span className="text-xs uppercase tracking-widest text-spiritual-gold block mb-1">
                {activePhoto.categoryLabel}
              </span>
              <h3 className="text-2xl font-serif text-spiritual-ivory">
                {activePhoto.title}
              </h3>
              <p className="text-xs sm:text-sm text-spiritual-sand font-light mt-1">
                {activePhoto.caption}
              </p>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
