import "@fontsource-variable/manrope";
import "./globals.css";

export const metadata = {
  title: "Atlas Finance",
  description:
    "Suas contas, receitas, despesas e transferências em um só lugar.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="pt-BR">
      <body>{children}</body>
    </html>
  );
}
