import type { Metadata, Viewport } from "next";
import { JetBrains_Mono, Plus_Jakarta_Sans } from "next/font/google";
import { PwaRegister } from "@/components/PwaRegister";
import "./globals.css";

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-jakarta",
  weight: ["400", "500", "600", "700", "800"],
});

const jetbrains = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains",
  weight: ["500", "600", "700"],
});

export const metadata: Metadata = {
  title: {
    default: "FichaVehicular",
    template: "%s · FichaVehicular",
  },
  description: "La historia clínica compartida de tu vehículo. Vos decidís quién la ve.",
  applicationName: "FichaVehicular",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    title: "FichaVehicular",
    statusBarStyle: "default",
  },
  icons: {
    icon: "/icons/icon-192.png",
    apple: "/icons/apple-touch-icon.png",
  },
};

export const viewport: Viewport = {
  themeColor: "#0B3A5B",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="es-AR">
      <body className={`${jakarta.variable} ${jetbrains.variable} antialiased`}>
        <PwaRegister />
        {children}
      </body>
    </html>
  );
}
