// Obrazki pokazywane graczom przez Mistrza Gry.
//
// Zbiór Mistrza Gry leży na jego koncie: users/{uid}/picIndex/{id} = { n: nazwa, th: miniatura, ts }
// i osobno users/{uid}/pics/{id} = obrazek (data URL), żeby lista wczytywała tylko miniatury.
// Gracze dostają kopię dopiero po pokazaniu: lobbies/{kod}/show/{all | uid} = { id, img, name?, ts }.

const MAX_SIDE = 1400, MAX_CHARS = 560000; // ok. 420 kB: ostro na całym ekranie, a wczytuje się od razu
export const NAME_MAX = 60;

// Obrazek od innej osoby: tylko plik ze strony albo obrazek zapisany w tekście, nigdy obcy adres.
export const safeImage = (s) => (typeof s === "string" && /^(data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+|assets\/obrazki\/[a-z_]+\.jpg)$/.test(s) ? s : null);

function draw(src, side) {
  const k = Math.min(1, side / Math.max(src.width, src.height));
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(src.width * k)); c.height = Math.max(1, Math.round(src.height * k));
  const g = c.getContext("2d");
  g.imageSmoothingQuality = "high";
  g.drawImage(src, 0, 0, c.width, c.height);
  return c;
}
function encode(c, q) {
  const w = c.toDataURL("image/webp", q);
  if (w.startsWith("data:image/webp")) return w;
  // przeglądarka bez zapisu WebP: JPEG na ciemnym tle
  const f = document.createElement("canvas"), g = f.getContext("2d");
  f.width = c.width; f.height = c.height;
  g.fillStyle = "#17100a"; g.fillRect(0, 0, f.width, f.height); g.drawImage(c, 0, 0);
  return f.toDataURL("image/jpeg", q);
}

// Plik z dysku albo schowka -> { img, th }: zmniejszony obrazek i miniatura.
export async function readPicture(file) {
  if (!/^image\//.test(file.type)) throw new Error("To nie jest obrazek.");
  if (file.size > 30e6) throw new Error("Plik jest za duży (najwyżej 30 MB).");
  let bmp;
  try { bmp = await createImageBitmap(file); } catch { throw new Error("Nie udało się odczytać obrazka „" + (file.name || "ze schowka") + "”."); }
  let img = "";
  for (const [side, q] of [[MAX_SIDE, 0.85], [MAX_SIDE, 0.72], [1100, 0.72], [900, 0.6], [700, 0.5]]) {
    img = encode(draw(bmp, side), q);
    if (img.length <= MAX_CHARS) break;
  }
  const th = encode(draw(bmp, 220), 0.7);
  bmp.close();
  return { img, th };
}

export class PictureLibrary {
  constructor(fb) { this.fb = fb; }
  ref(p) { return this.fb.ref("users/" + this.fb.uid + (p ? "/" + p : "")); }
  onIndex(cb) { return this.fb.db.onValue(this.ref("picIndex"), (s) => cb(s.val() || {}), () => cb({})); }
  get(id) { return this.fb.db.get(this.ref("pics/" + id)).then((s) => s.val()); }
  async add(name, { img, th }) {
    const id = this.fb.db.push(this.ref("picIndex")).key;
    await this.fb.db.update(this.ref(""), { ["pics/" + id]: img, ["picIndex/" + id]: { n: name.slice(0, NAME_MAX), th, ts: this.fb.TS() } });
    return id;
  }
  rename(id, name) { return this.fb.db.set(this.ref("picIndex/" + id + "/n"), name.slice(0, NAME_MAX)); }
  remove(id) { return this.fb.db.update(this.ref(""), { ["pics/" + id]: null, ["picIndex/" + id]: null }); }
}
