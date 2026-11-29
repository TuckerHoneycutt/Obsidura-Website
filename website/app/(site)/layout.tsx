import { ViewTransition } from "react";
import { Footer } from "@/components/footer";
import { MotionProvider } from "@/components/motion-provider";
import { Nav } from "@/components/nav";
import { SmoothScroll } from "@/components/smooth-scroll";
import { ViewportFrame } from "@/components/viewport-frame";

/** The marketing site's frame: nav, footer, the viewport rules and page transitions. The archive has its own. */
export default function SiteLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <>
      <SmoothScroll />
      <ViewportFrame />
      <MotionProvider>
        {/* Nav and Footer live in the layout so they persist across
            client navigations; only the page content transitions. */}
        <Nav />
        {/*
          Links that move between chapters declare their direction with
          transitionTypes, and the page slides to match: forward pushes
          left, back pushes right. Untagged navigations (deep links, the
          browser's own back button) fall through to the plain rise.
        */}
        <ViewTransition
          enter={{
            "nav-forward": "nav-forward",
            "nav-back": "nav-back",
            default: "page-enter",
          }}
          exit={{
            "nav-forward": "nav-forward",
            "nav-back": "nav-back",
            default: "page-exit",
          }}
        >
          {children}
        </ViewTransition>
        <Footer />
      </MotionProvider>
    </>
  );
}
