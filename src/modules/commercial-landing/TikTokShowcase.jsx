import "./tiktok-showcase.css";

const profileUrl = "https://www.tiktok.com/@eyrsolutionsgt";
const creatorEmbed = `<!doctype html>
<html lang="es">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Videos de EyR Solutions en TikTok</title>
<style>
  body { margin: 0; color: #fff; background: #101e2d; font: 16px system-ui, sans-serif; }
  blockquote { margin: 0 auto; max-width: 720px; }
  iframe { display: block; width: 100% !important; height: 100vh !important; border: 0; }
  a { color: #ffad45; }
</style>
<blockquote class="tiktok-embed" cite="${profileUrl}"
  data-unique-id="eyrsolutionsgt" data-embed-type="creator">
  <section><a href="${profileUrl}" target="_blank" rel="noopener noreferrer">Ver @eyrsolutionsgt en TikTok</a></section>
</blockquote>
<script async src="https://www.tiktok.com/embed.js"></script>
</html>`;

export default function TikTokShowcase() {
  return (
    <section className="ec-section ec-tiktok" aria-labelledby="ec-tiktok-title">
      <div className="ec-wrap ec-tiktok-layout">
        <div>
          <p className="ec-eyebrow">EYR SOLUTIONS EN TIKTOK</p>
          <h2 id="ec-tiktok-title">Últimos videos <br />de EyR</h2>
          <a className="ec-button ec-button-orange" href={profileUrl} target="_blank" rel="noopener noreferrer">
            Ver perfil en TikTok <span aria-hidden="true">↗</span>
          </a>
        </div>
        <iframe
          className="ec-tiktok-feed"
          title="Videos recientes de EyR Solutions en TikTok"
          srcDoc={creatorEmbed}
          loading="lazy"
          sandbox="allow-scripts allow-popups allow-popups-to-escape-sandbox allow-presentation"
          allow="autoplay; fullscreen"
        />
      </div>
    </section>
  );
}
