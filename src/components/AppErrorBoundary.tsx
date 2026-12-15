import { Component, type ReactNode } from "react";

// Without this, any crash (for example a screen file that a newer version replaced)
// leaves a blank white page. Here the user sees a message and a button that reloads
// the newest version instead.
export class AppErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(error: unknown) {
    console.error("App crashed:", error);
  }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div dir="rtl" style={{ minHeight: "100vh", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 16, padding: 24, fontFamily: "Heebo, sans-serif", textAlign: "center" }}>
        <h1 style={{ fontSize: 22, margin: 0 }}>המערכת עודכנה</h1>
        <p style={{ margin: 0, color: "#555" }}>צריך לטעון אותה מחדש כדי להמשיך.</p>
        <button
          onClick={() => window.location.reload()}
          style={{ background: "#4059dd", color: "#fff", border: 0, borderRadius: 10, padding: "12px 28px", fontSize: 16 }}
        >
          טעינה מחדש
        </button>
      </div>
    );
  }
}
