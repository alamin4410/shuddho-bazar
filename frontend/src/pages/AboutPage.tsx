import { Link } from "react-router-dom";
import { FlaskConical, Handshake, Leaf, Wheat } from "lucide-react";

export function AboutPage() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 space-y-14">
      <section className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
        <div className="lg:col-span-6 space-y-5">
          <h1 className="font-display text-3xl font-bold leading-snug text-ink sm:text-4xl">
            প্রান্তিক খামারিদের পরিশ্রম ও খাঁটি স্বাদের সেতুবন্ধন
          </h1>
          <p className="text-base font-semibold leading-relaxed text-ink-muted sm:text-[17px]">
            শুদ্ধ বাজারের যাত্রা শুরু হয়েছে একটি সহজ বিশ্বাস থেকে — প্রতিটি পরিবারের পাতে নিরাপদ ও ভেজালমুক্ত খাবার পৌঁছে দেওয়া। আমরা কোনো মধ্যস্বত্বভোগী ছাড়া সরাসরি কৃষক ও খামারিদের কাছ থেকে পণ্য সংগ্রহ করি।
          </p>
          <p className="text-base font-semibold leading-relaxed text-ink-muted sm:text-[17px]">
            সিরাজগঞ্জ ও পাবনার গাওয়া ঘি, সুন্দরবনের মৌয়ালদের সংগৃহীত মধু, রাজশাহীর কাঠের ঘানি ভাঙা সরিষার তেল এবং সিলেটের বাগানের সতেজ চা আমাদের প্রতিটি পণ্যে প্রকৃতির আসল ঘ্রাণ ধরে রাখে।
          </p>
          <div className="pt-2">
            <Link
              to="/shop"
              className="inline-flex h-11 items-center justify-center rounded-full bg-forest px-7 text-sm font-bold text-white hover:bg-forest-dark transition-colors"
            >
              পণ্যগুলো দেখুন
            </Link>
          </div>
        </div>

        <div className="lg:col-span-6">
          <div className="grid grid-cols-2 gap-3 rounded-2xl border border-stone-border bg-mint-fine-grid p-3 shadow-sm">
            <div className="aspect-[4/3] overflow-hidden rounded-xl border border-stone-border/60 bg-paper">
              <img
                src="/images/hd/ghee-hd-1.jpg"
                alt="পাবনা ডেইরি বিশুদ্ধ ঘি"
                className="h-full w-full object-cover"
              />
            </div>
            <div className="aspect-[4/3] overflow-hidden rounded-xl border border-stone-border/60 bg-paper">
              <img
                src="/images/hd/honey-1.jpg"
                alt="প্রাকৃতিক খাঁটি মধু"
                className="h-full w-full object-cover"
              />
            </div>
            <div className="aspect-[4/3] overflow-hidden rounded-xl border border-stone-border/60 bg-paper">
              <img
                src="/images/hd/tea-jar-1.jpg"
                alt="সিলেটের সতেজ প্রিমিয়াম চা"
                className="h-full w-full object-cover"
              />
            </div>
            <div className="aspect-[4/3] overflow-hidden rounded-xl border border-stone-border/60 bg-paper">
              <img
                src="/images/hd/dates-1.jpg"
                alt="বাছাই করা খাঁটি খেজুর"
                className="h-full w-full object-cover"
              />
            </div>
          </div>
        </div>
      </section>

      <section className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {[
          {
            icon: Wheat,
            title: "সরাসরি উৎস থেকে",
            desc: "দেশের নানা প্রান্তের বিশ্বস্ত খামারি ও উৎপাদকদের কাছ থেকে সরাসরি সংগ্রহ।",
          },
          {
            icon: FlaskConical,
            title: "মান যাচাই",
            desc: "প্রতিটি ব্যাচ প্যাকেটজাত করার আগে বিশুদ্ধতা ও সতেজতা পরীক্ষা করা হয়।",
          },
          {
            icon: Leaf,
            title: "প্রাকৃতিক প্রক্রিয়া",
            desc: "কৃত্রিম রং, সুগন্ধি বা ক্ষতিকর প্রিজারভেটিভ থেকে সম্পূর্ণ মুক্ত।",
          },
          {
            icon: Handshake,
            title: "ন্যায্য মূল্য",
            desc: "উৎপাদকদের ন্যায্য পারিশ্রমিক নিশ্চিত করে ক্রেতাদের জন্য সাশ্রয়ী দাম।",
          },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <div
              key={item.title}
              className="rounded-2xl border border-stone-border bg-mint-fine-grid-soft p-6 shadow-sm space-y-3"
            >
              <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-[#EAF3E4] text-forest">
                <Icon className="h-5 w-5 stroke-[2]" />
              </span>
              <h2 className="font-display text-lg font-bold text-ink">{item.title}</h2>
              <p className="text-[15px] font-medium leading-relaxed text-ink-muted">{item.desc}</p>
            </div>
          );
        })}
      </section>
    </div>
  );
}
