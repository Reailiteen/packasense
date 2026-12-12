import { Play } from "lucide-react";

const pitchVideo = "/videos/PackaSense_2_Minute_Pitch.mp4";

export default function VideoPage() {
  return (
    <div className="page-content video-page">
      <header className="page-heading">
        <div>
          <p className="eyebrow"><span className="eyebrow-dot" /> PackaSense media</p>
          <h1 className="page-title">Video</h1>
          <p className="page-description">Watch the PackaSense product pitch for Track 02 · Circular Materials.</p>
        </div>
      </header>
      <section className="panel video-showcase" aria-labelledby="video-title">
        <div className="panel-header">
          <div>
            <h2 className="panel-heading" id="video-title">PackaSense product pitch</h2>
            <span className="panel-subheading">1:58 · English narration and subtitles</span>
          </div>
          <Play size={15} aria-hidden="true" style={{ color: "var(--mint)" }} />
        </div>
        <div className="video-player-frame">
          <video
            className="showcase-video"
            aria-labelledby="video-title"
            controls
            playsInline
            preload="metadata"
            width={1920}
            height={1080}
            poster="/videos/packasense-pitch-poster.jpg"
          >
            <source src={pitchVideo} type="video/mp4" />
            <a href={pitchVideo}>Download the PackaSense product pitch</a>
          </video>
        </div>
      </section>
    </div>
  );
}
