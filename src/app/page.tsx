import { Header } from "@/components/Header";
import { ConverterHero } from "@/components/ConverterHero";
import { FaqSection } from "@/components/FaqSection";
import { Footer } from "@/components/Footer";

export default function HomePage() {
  return (
    <div className="flex min-h-screen flex-col">
      <Header />
      <main className="flex-1">
        <ConverterHero />
        <FaqSection />
      </main>
      <Footer />
    </div>
  );
}
