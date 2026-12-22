export default function WatermarkVideo() {
  return (
    <div className="site-watermark" aria-hidden="true">
      <video
        className="site-watermark-video"
        autoPlay
        loop
        muted
        playsInline
        preload="metadata"
        poster="/uch-aerial-watermark.webp"
      >
        <source src="/uch-aerial-watermark-motion.mp4" type="video/mp4" />
      </video>
      <div className="site-watermark-overlay" />
    </div>
  );
}
