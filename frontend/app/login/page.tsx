import Brand from "@/components/brand";
import LoginForm from "@/components/auth/login-form";

function Peaks() {
  return (
    <svg
      className="peaks"
      viewBox="0 0 720 510"
      preserveAspectRatio="none"
      aria-hidden
    >
      <defs>
        <radialGradient id="light">
          <stop stopColor="#71ffd5" stopOpacity=".62" />
          <stop offset="1" stopColor="#138e87" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="sun" x2="0" y2="1">
          <stop stopColor="#b2ffdf" />
          <stop offset="1" stopColor="#4dddc1" stopOpacity=".1" />
        </linearGradient>
        <linearGradient id="sky" x2="0" y2="1">
          <stop stopColor="#0c4453" />
          <stop offset="1" stopColor="#071429" />
        </linearGradient>
      </defs>
      <circle cx="460" cy="250" r="310" fill="url(#light)" />
      {Array.from({ length: 100 }, (_, i) => (
        <circle
          key={i}
          cx={(i * 113) % 720}
          cy={(i * i * 37) % 310}
          r={i % 3 === 0 ? 1.3 : 0.7}
          fill="#befded"
          opacity=".52"
        />
      ))}
      <circle cx="460" cy="232" r="109" fill="url(#sun)" />
      {["#329a97", "#19767d", "#105064", "url(#sky)", "#08192c"].map(
        (color, k) => {
          const points = Array.from({ length: 361 }, (_, i) => {
            const x = i * 2;
            const y =
              276 +
              k * 49 +
              48 * Math.sin(x * 0.012 + k * 2) +
              16 * Math.sin(x * 0.03 + k) +
              5 * Math.sin(x * 0.15) +
              3 * Math.sin(i * 28);
            return x + "," + y.toFixed(1);
          });
          return (
            <polygon
              key={color}
              fill={color}
              points={points.join(" ") + " 720,550 0,550"}
            />
          );
        },
      )}
      {[0, 1, 2, 3, 4, 5, 6].map((i) => (
        <path
          key={i}
          d={`M-10 ${370 + i * 12} Q155 ${260 + i * 12} 316 ${385 + i * 11}T740 ${370 + i * 10}`}
          stroke="#52dac7"
          opacity=".13"
          fill="none"
        />
      ))}
      <path
        d="M-20 360 99 295 170 319 288 220 377 248 485 165 535 184 720 48"
        stroke="#a1ffe4"
        fill="none"
        strokeWidth="2.5"
      />
      {[
        [99, 295],
        [170, 319],
        [288, 220],
        [377, 248],
        [485, 165],
        [535, 184],
      ].map(([x, y]) => (
        <circle
          key={x}
          cx={x}
          cy={y}
          r="5"
          fill="#eaffef"
          stroke="#58edc2"
          strokeWidth="3"
        />
      ))}
    </svg>
  );
}
export default function LoginPage() {
  return (
    <main className="access">
      <section className="landscape">
        <Brand />
        <div className="intro">
          <h1>
            Seu dinheiro,
            <br />
            <span>em perspectiva.</span>
          </h1>
          <p>
            Acompanhe suas contas e veja para onde vai cada real, mês a mês.
          </p>
        </div>
        <Peaks />
      </section>
      <section className="entry">
        <LoginForm />
      </section>
    </main>
  );
}
