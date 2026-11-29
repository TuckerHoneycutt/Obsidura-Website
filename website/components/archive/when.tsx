"use client";

import { useEffect, useState } from "react";
import { ARCHIVE_TIME_ZONE, formatWhen } from "@/lib/archive/format";

/**
 * When an entry was published: Central time from the server, then the reader's own time zone once the page
 * runs in their browser.
 */
export function When({ date }: { date: string }) {
  const d = new Date(date);
  const [text, setText] = useState(() => formatWhen(d, ARCHIVE_TIME_ZONE));
  useEffect(() => {
    // After hydration, so the server's text and the first render match.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setText(formatWhen(new Date(date)));
  }, [date]);
  return <time dateTime={date}>{text}</time>;
}
