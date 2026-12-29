import Image from "next/image";
import Link from "next/link";
import Avatar from "../Avatar";
import ActivityFooter from "./ActivityFooter";
import SpoilerNote from "./SpoilerNote";
import type { EnrichedActivity } from "@/lib/queries/activity";
import { posterSrc } from "@/lib/poster-src";

type Item = Extract<EnrichedActivity, { kind: "watch_logged" }>;

export default function ActivityWatchLogged({ item }: { item: Item }) {
  return (
    <div style={{ display: "flex", gap: 12, padding: "12px 0", borderBottom: "1px solid #2a2a2a" }}>
      <Avatar name={item.actor.username} color="var(--accent)" size={36} url={item.actor.avatar_url} />
      <div style={{ flex: 1 }}>
        <div style={{ fontFamily: "var(--font-ui)", fontSize: 14, lineHeight: 1.4 }}>
          <Link prefetch={false} href={`/p/${encodeURIComponent(item.actor.username)}`} style={{ color: "var(--bone)", fontWeight: 700 }}>{item.actor.username}</Link>
          {" watched "}
          <Link prefetch={false} href={`/film/${item.film.id}`} style={{ color: "var(--accent)", fontStyle: "italic" }}>{item.film.title}</Link>
          {item.recommended !== null && (
            <span
              className="caps"
              style={{
                marginLeft: 8,
                padding: "1px 6px",
                fontSize: 9,
                background: item.recommended ? "var(--highlight)" : "var(--danger)",
                color: item.recommended ? "var(--highlight-ink)" : "var(--danger-ink)",
              }}
            >
              {item.recommended ? "consecrated" : "cursed"}
            </span>
          )}
          {"."}
        </div>
        {item.note && (
          <SpoilerNote
            note={item.note}
            hidden={item.spoiler && !item.viewerHasWatched}
          />
        )}
        <ActivityFooter item={item} />
      </div>
      <Link prefetch={false} href={`/film/${item.film.id}`}>
        <Image src={posterSrc(item.film.artwork_url, 40)} alt={item.film.title} width={40} height={60} style={{ display: "block", objectFit: "cover", border: "1px solid var(--void)" }} />
      </Link>
    </div>
  );
}
