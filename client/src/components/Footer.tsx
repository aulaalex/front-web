import { IMAGES } from "@/utils/constants";

interface FooterProps {
  variant?: "login" | "page";
}

export default function Footer({ variant = "page" }: FooterProps) {
  const className = variant === "login" ? "login-footer" : "page-footer";
  return (
    <footer className={className}>
      <img
        className="footer-img footer-dark"
        src={IMAGES.footerDark}
        alt="Desenvolvido por Arbotech"
      />
      <img
        className="footer-img footer-light"
        src={IMAGES.footerLight}
        alt="Desenvolvido por Arbotech"
      />
    </footer>
  );
}
