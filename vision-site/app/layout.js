import "./style.css";

export const metadata = {
  title: "GigDock | All the ways you work. One place to manage them.",
  description: "Explore the GigDock product vision for connected tools and AI for gig workers and freelancers.",
  metadataBase: new URL("https://gigdock-vision.vercel.app"),
  openGraph: { title: "GigDock | All the ways you work. One place to manage them.", siteName: "GigDock", type: "website" },
};

export default function Layout({ children }) {
  return <html lang="en"><body>{children}</body></html>;
}
