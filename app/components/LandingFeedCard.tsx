import Link from "next/link";
import Image from "next/image";
import Avatar from "./Avatar";
import { relativeTime } from "./activity/relativeTime";
import { renderCopyText, PitSeal } from "./activity/systemEventParts";
import { getPitKicker, getPitPriceVars, type PitTier } from "@/lib/feed-events/tier";
import { resolvePitTiers } from "@/lib/feed-events/pitCadence";
import type { LandingFeedRow, LandingFilm } from "@/lib/queries/landing";
import { posterSrc } from "@/lib/poster-src";

// Pre-login landing page feed card. Static server-rendered snapshot of real
// site activity (cached 5 min upstream) — timestamps are as-of cache time.

function Title({ film }: { film: LandingFilm }) {
  return <em className="head">{film.title}</em>;
}

function Sentence({ row }: { row: LandingFeedRow }) {
  switch (row.kind) {
    case "watch_logged":
      return <><b>{row.actor.username}</b> watched <Title film={row.film} /> 👁</>;
    case "review_published":
      return <><b>{row.actor.username}</b> published a review of <Title film={row.film} /></>;
    case "recommendation_sent":
      return <><b>{row.actor.username}</b> pressed <Title film={row.film} /> on <b>{row.recipient.username}</b></>;
    case "watchlist_added":
      return <><b>{row.actor.username}</b> is stalking <Title film={row.film} /></>;
    case "library_added":
      return <><b>{row.actor.username}</b> now owns <Title film={row.film} /></>;
    case "system":
      return <>{renderCopyText(row.event.copy, row.event.film?.id)}</>;
  }
}

function Thumb({ film, pit = false }: { film: LandingFilm | null; pit?: boolean }) {
  if (!film) return <span style={{ width: 30, flexShrink: 0 }} />;
  const edge = pit ? "var(--pit-cream-dim)" : "var(--bone)";
  return (
    <Link href={`/film/${film.id}`} prefetch={false} style={{ marginLeft: "auto", flexShrink: 0 }}>
      {film.artwork_url ? (
        <Image
          src={posterSrc(film.artwork_url, 30)}
          alt={film.title}
          width={30}
          height={44}
          style={{ width: 30, height: 44, objectFit: "cover", border: `1.5px solid ${edge}`, display: "block" }}
        />
      ) : (
        <span style={{ display: "block", width: 30, height: 44, background: pit ? "var(--pit-plum-line)" : "var(--void-3)", border: `1.5px solid ${edge}` }} />
      )}
    </Link>
  );
}

export default function LandingFeedCard({ rows }: { rows: LandingFeedRow[] }) {
  const pitTiers = resolvePitTiers(
    rows.map(row => row.kind === "system" ? { type: "system" as const, event: row.event } : { type: "user" as const, item: row }),
  );

  return (
    <div className="landing-feed-card">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 4 }}>
        <span className="caps" style={{ fontSize: 11, color: "var(--highlight)" }}><span aria-hidden="true">⛧</span> The Feed</span>
        <span className="caps" style={{ fontSize: 9, color: "var(--muted)" }}>live · unhallowed hours</span>
      </div>
      {rows.map(row => {
        if (row.kind !== "system") {
          return (
            <div key={row.id} className="landing-feed-row">
              <Avatar name={row.actor.display_name || row.actor.username} url={row.actor.avatar_url} size={26} />
              <div style={{ fontFamily: "var(--font-ui)", fontSize: 13, lineHeight: 1.35 }}>
                <Sentence row={row} />
                <div className="caps" style={{ fontSize: 8, color: "var(--muted)", marginTop: 3 }}>
                  {relativeTime(row.created_at)}
                </div>
              </div>
              <Thumb film={row.film} />
            </div>
          );
        }
        const tier: PitTier = pitTiers.get(row.event.id) ?? "whisper";
        const kicker = getPitKicker(row.event, tier);
        const { price, oldPrice } = getPitPriceVars(row.event);
        return (
          <div key={row.id} className={`landing-feed-row pit-${tier}`}>
            {tier !== "whisper" && <PitSeal size={32} />}
            <div style={{ fontFamily: "var(--font-ui)", fontSize: 13, lineHeight: 1.35, flex: 1 }}>
              <div className="pit-kicker" style={{ fontSize: 8 }}>FROM THE PIT · {kicker}</div>
              <div className="pit-copy" style={{ marginTop: 2 }}>
                <Sentence row={row} />
                {tier === "full" && price != null && oldPrice != null && (
                  <span style={{ marginLeft: 6, color: "var(--pit-cream-dim)" }}>
                    (${price.toFixed(2)}, was ${oldPrice.toFixed(2)})
                  </span>
                )}
              </div>
              <div className="caps" style={{ fontSize: 8, color: "var(--pit-cream-dim)", marginTop: 3 }}>
                {relativeTime(row.created_at)}
              </div>
            </div>
            <Thumb film={row.event.film} pit />
          </div>
        );
      })}
    </div>
  );
}
