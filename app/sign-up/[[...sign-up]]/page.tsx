import { SignUp } from "@clerk/nextjs";

export default function SignUpPage() {
  return (
    <div className="min-h-screen flex items-center justify-center" style={{ background: "var(--bg-primary)" }}>
      <div className="w-full max-w-md px-4">
        <div className="text-center mb-8">
          <div className="inline-flex items-center gap-2 mb-4">
            <div className="w-10 h-10 rounded-xl bg-brand-500 flex items-center justify-center text-white font-display font-bold text-lg">P</div>
            <span className="font-display text-2xl font-bold text-white">Pulse</span>
          </div>
          <p className="text-sm" style={{ color: "var(--text-secondary)" }}>Join thousands having real-time conversations.</p>
        </div>
        <SignUp />
      </div>
    </div>
  );
}
