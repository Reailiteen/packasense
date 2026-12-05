import { Play } from "lucide-react";

export default function VideoPage() {
  return (
    <div className="page-content video-page">
      <header className="page-heading">
        <div>
          <p className="eyebrow"><span className="eyebrow-dot" /> PackaSense media</p>
          <h1 className="page-title">Video</h1>
          <p className="page-description">A short sample clip with playback controls.</p>
        </div>
      </header>
      <section className="panel video-showcase" aria-labelledby="video-title">
        <div className="panel-header">
          <div>
            <h2 className="panel-heading" id="video-title">Flower study</h2>
            <span className="panel-subheading">Sample footage · locally served</span>
          </div>
          <Play size={15} aria-hidden="true" style={{ color: "var(--mint)" }} />
        </div>
        <div className="video-player-frame">
          <video
            className="showcase-video"
            aria-label="Sample video of flowers"
            controls
            playsInline
            preload="metadata"
            poster="/images/produce-punnet.webp"
          >
            <source src="/videos/flower-sample.mp4" type="video/mp4" />
            Your browser does not support HTML video.
          </video>
        </div>
        <div className="panel-body video-caption">
          The clip is a CC0 sample video included as a local prototype asset.
        </div>
      </section>
    </div>
  );
}
