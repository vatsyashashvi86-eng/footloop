// The starting catalogue: 24 shoes, 6 per brand.
// colors = [background1, background2, shoe body, accent] (used only for the generated placeholder images)
const slugify = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');

const raw = [
  // ---------- NIKE ----------
  ['Nike', 'Air Zoom Pegasus 41', 11995, 'running', ['#fef3c7', '#fde68a', '#111827', '#f97316'],
    'A dependable daily trainer with a springy, cushioned ride for easy miles and tempo days alike.',
    ['Responsive foam cushioning', 'Breathable engineered mesh upper', 'Durable rubber outsole for road grip']],
  ['Nike', 'Revolution 7', 4195, 'running', ['#dbeafe', '#bfdbfe', '#1e3a8a', '#fafafa'],
    'A lightweight, budget-friendly runner that keeps things soft and simple for new runners.',
    ['Soft foam midsole', 'Lightweight mesh upper', 'Flexible everyday outsole']],
  ['Nike', "Air Force 1 '07", 9695, 'casual', ['#f4f4f5', '#e4e4e7', '#fafafa', '#a1a1aa'],
    'The court classic turned street staple, with a clean look that goes with almost everything.',
    ['Clean leather-look upper', 'Cushioned sole unit', 'Timeless low-top shape']],
  ['Nike', 'Dunk Low Retro', 9995, 'casual', ['#fce7f3', '#fbcfe8', '#1f2937', '#ffffff'],
    'Retro basketball heritage with bold colour blocking and a low-cut profile for daily wear.',
    ['Colour-blocked panels', 'Padded low-top collar', 'Grippy rubber cupsole']],
  ['Nike', 'Air Max 90', 12995, 'casual', ['#fee2e2', '#fecaca', '#374151', '#ef4444'],
    'A heritage runner with a visible cushioning window and layered panels that never go out of style.',
    ['Visible air-unit heel', 'Layered mixed-material upper', 'Waffle-pattern outsole']],
  ['Nike', 'LeBron Witness 8', 9295, 'basketball', ['#ede9fe', '#ddd6fe', '#4c1d95', '#fbbf24'],
    'A stable, supportive court shoe built for quick cuts and hard stops on indoor floors.',
    ['Supportive midfoot strap', 'Cushioned heel for landings', 'Multi-directional traction pattern']],

  // ---------- ADIDAS ----------
  ['Adidas', 'Ultraboost Light', 17999, 'running', ['#e0e7ff', '#c7d2fe', '#111827', '#6366f1'],
    'A plush long-run favourite with a stretchy knit upper and a bouncy, energy-returning midsole.',
    ['Bouncy energy-return midsole', 'Sock-like knit upper', 'High-grip rubber outsole']],
  ['Adidas', 'Duramo SL', 4999, 'running', ['#dcfce7', '#bbf7d0', '#14532d', '#fafafa'],
    'An easy-going everyday runner that is light on the foot and light on the wallet.',
    ['Lightweight cushioning', 'Breathable mesh upper', 'Smooth heel-to-toe transition']],
  ['Adidas', 'Samba OG', 10999, 'casual', ['#fef9c3', '#fef08a', '#18181b', '#eab308'],
    'A terrace icon with a suede toe and gum sole that pairs with jeans or joggers.',
    ['Suede toe overlay', 'Classic gum rubber sole', 'Slim low-profile fit']],
  ['Adidas', 'Stan Smith', 8999, 'casual', ['#f4f4f5', '#e4e4e7', '#fafafa', '#16a34a'],
    'The minimalist court sneaker in a clean white finish, easy to dress up or down.',
    ['Smooth clean upper', 'Perforated side detailing', 'Durable cupsole']],
  ['Adidas', 'Forum Low', 9499, 'casual', ['#e0f2fe', '#bae6fd', '#f8fafc', '#2563eb'],
    '80s basketball style, reworked as a low-top with a bold ankle strap detail.',
    ['Retro court styling', 'Cushioned insole', 'Strong rubber outsole']],
  ['Adidas', 'Dame 9', 9999, 'basketball', ['#fae8ff', '#f5d0fe', '#1e1b4b', '#e879f9'],
    'A guard-friendly court shoe with a low, quick feel and plenty of traction for sharp movement.',
    ['Low-profile court feel', 'Responsive forefoot cushioning', 'Herringbone traction pattern']],

  // ---------- PUMA ----------
  ['Puma', 'Velocity Nitro 3', 10999, 'running', ['#ffedd5', '#fed7aa', '#7c2d12', '#fafafa'],
    'A smooth, cushioned trainer made for steady mileage, with a wide base that feels stable underfoot.',
    ['Soft, lively midsole', 'Stable wide base', 'Breathable mesh upper']],
  ['Puma', 'Deviate Nitro 2', 15999, 'running', ['#ecfccb', '#d9f99d', '#1a2e05', '#84cc16'],
    'A performance-minded runner with a springy feel, built for faster days and longer efforts.',
    ['Springy performance foam', 'Rocker-shaped sole', 'Lightweight engineered upper']],
  ['Puma', 'Suede Classic XXI', 7999, 'casual', ['#fee2e2', '#fecaca', '#b91c1c', '#fafafa'],
    'A street-style legend in soft suede, with a formstripe and a cushioned footbed for all-day comfort.',
    ['Soft suede upper', 'Padded footbed', 'Classic rubber sole']],
  ['Puma', 'Smash v2', 3999, 'casual', ['#f4f4f5', '#e4e4e7', '#fafafa', '#0f172a'],
    'A simple, affordable court-inspired sneaker that works for college, work and weekends.',
    ['Easy-wear low-top', 'Light cushioned insole', 'Flexible rubber outsole']],
  ['Puma', 'RS-X', 9999, 'casual', ['#cffafe', '#a5f3fc', '#0e7490', '#f97316'],
    'A chunky, colourful retro-future sneaker that turns heads and stays comfortable.',
    ['Chunky layered design', 'Cushioned running-inspired sole', 'Mixed mesh and synthetic upper']],
  ['Puma', 'MB.04', 11999, 'basketball', ['#fef3c7', '#fde68a', '#0f172a', '#22d3ee'],
    'A bold, responsive hoops shoe with a secure fit for aggressive play.',
    ['Responsive cushioning', 'Secure lockdown fit', 'Durable traction outsole']],

  // ---------- NEW BALANCE ----------
  ['New Balance', 'Fresh Foam X 880v14', 13999, 'running', ['#e0f2fe', '#bae6fd', '#1e293b', '#38bdf8'],
    'A plush, do-it-all daily trainer that stays comfortable from short jogs to long runs.',
    ['Plush Fresh Foam cushioning', 'Soft engineered mesh upper', 'Durable blown-rubber outsole']],
  ['New Balance', 'FuelCell Rebel v4', 13499, 'running', ['#fce7f3', '#fbcfe8', '#831843', '#fafafa'],
    'A light, bouncy trainer for quicker runs and for days when you just want the miles to feel fun.',
    ['Bouncy, light midsole', 'Breathable mesh upper', 'Smooth, snappy ride']],
  ['New Balance', '574', 8999, 'casual', ['#f5f5f4', '#e7e5e4', '#57534e', '#a8a29e'],
    'The everyday classic: soft suede and mesh, a cushioned sole, and a shape that fits everything.',
    ['Suede and mesh upper', 'Comfortable cushioned midsole', 'Timeless silhouette']],
  ['New Balance', '550', 11999, 'casual', ['#ecfdf5', '#d1fae5', '#fafafa', '#15803d'],
    'Throwback basketball style with a clean leather look and a slightly chunky, retro stance.',
    ['Retro court design', 'Cushioned midsole', 'Durable rubber outsole']],
  ['New Balance', '327', 9999, 'casual', ['#fff7ed', '#ffedd5', '#a8a29e', '#ea580c'],
    'A 70s running-inspired sneaker with an oversized logo panel and a light, flexible feel.',
    ['Retro running profile', 'Lightweight suede and nylon upper', 'Wide, stable outsole']],
  ['New Balance', 'TWO WXY v4', 11999, 'basketball', ['#f1f5f9', '#e2e8f0', '#0f172a', '#facc15'],
    'A well-balanced court shoe with a comfortable fit and reliable grip for indoor play.',
    ['Balanced cushioning', 'Comfortable, supportive fit', 'Grippy court outsole']],
];

module.exports = raw.map(([brand, name, price, category, colors, description, features]) => {
  const slug = slugify(`${brand} ${name}`);
  return {
    brand, name, price, category, colors, description,
    features: features.join('\n'),         // 3 feature points, one per line
    slug,
    image_url: `/shoes/${slug}.svg`,       // served from the frontend's public/shoes folder
  };
});
