import Brand from "@/components/brand";
import LoginForm from "@/components/auth/login-form";
import Image from "next/image";

export default function LoginPage() {
  return (
    <main className="access">
      <div className="landscape">
        <Image
          src="/atlas-lago.webp"
          alt=""
          fill
          preload
          unoptimized
          className="scenery"
        />
        <Brand />
        <div className="intro">
          <p>
            Suas finanças,
            <br />
            <span>em equilíbrio.</span>
          </p>
          <div>
            Acompanhe seus gastos e descubra quanto sobra no fim de cada mês.
          </div>
        </div>
      </div>
      <section className="entry">
        <LoginForm />
      </section>
    </main>
  );
}
