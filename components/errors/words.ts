export type Kind = "404" | "500" | "offline";

export const WORDS: Record<Kind, { eyebrow: string; title: string; line: string }> = {
  "404": { eyebrow: "Error 404", title: "Page not found", line: "The link is wrong, or the page moved." },
  "500": { eyebrow: "Our fault", title: "This page broke on our side", line: "Try again in a moment. Your theme stays as you set it." },
  offline: { eyebrow: "Offline", title: "You are offline", line: "This page needs a connection. It loads again when you are back." },
};
