import Link from "next/link";
import { Compass, Home } from "lucide-react";

export default function NotFound() {
  return (
    <div className="min-h-[75vh] bg-spiritual-ivory text-spiritual-earth flex items-center justify-center px-4 pt-28 pb-20">
      <div className="max-w-lg w-full bg-white border border-spiritual-gold/30 rounded-md p-8 sm:p-10 text-center shadow-sacred space-y-5">
        <div className="inline-flex items-center justify-center w-14 h-14 rounded-full bg-spiritual-mist border border-spiritual-gold/35 text-spiritual-gold mx-auto">
          <Compass className="w-7 h-7" />
        </div>
        <span className="text-xs font-mono uppercase tracking-[0.25em] text-spiritual-goldDark block">
          404 • Page Not Found
        </span>
        <h1 className="text-3xl font-serif text-spiritual-earth">
          This Path Does Not Exist
        </h1>
        <p className="text-sm text-spiritual-earth/75 font-light leading-relaxed">
          The page you are looking for may have moved or is no longer available. Return to the sanctuary home or explore upcoming seva and events.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <Link
            href="/"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded bg-spiritual-earth text-spiritual-ivory text-xs uppercase tracking-wider font-semibold hover:bg-spiritual-charcoal transition"
          >
            <Home className="w-3.5 h-3.5 text-spiritual-gold" />
            <span>Return Home</span>
          </Link>
          <Link
            href="/donate"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded border border-spiritual-gold/50 text-spiritual-earth text-xs uppercase tracking-wider font-semibold hover:bg-spiritual-mist transition"
          >
            <span>Support Seva</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
