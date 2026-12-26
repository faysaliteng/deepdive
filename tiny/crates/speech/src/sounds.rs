//! The two parts of app/lib/sounds.js that are nothing but arithmetic, a hundred times a second: what the small JavaScript engine would need half a core for. The same steps with the same rounding (sums in 64 bits, what is kept in 32), so that the rest of sounds.js cannot tell them apart; test/sounds.test.js holds them side by side.
const RATE: f64 = 16000.0;

/// `createSpectrum(n)`: the size of each part of the sound, low to high.
pub struct Spectrum { n: usize, cos: Vec<f32>, sin: Vec<f32>, win: Vec<f32>, back: Vec<usize>, re: Vec<f32>, im: Vec<f32> }
impl Spectrum {
    pub fn new(n: usize) -> Spectrum {
        let n = n.next_power_of_two().clamp(2, 1 << 16); let turn = |i: usize| 2.0 * std::f64::consts::PI * i as f64 / n as f64; let bits = n.trailing_zeros();
        Spectrum { n, cos: (0..n / 2).map(|i| turn(i).cos() as f32).collect(), sin: (0..n / 2).map(|i| turn(i).sin() as f32).collect(), win: (0..n).map(|i| (0.5 - 0.5 * turn(i).cos()) as f32).collect(), back: (0..n).map(|i| i.reverse_bits() >> (usize::BITS - bits)).collect(), re: vec![0.0; n], im: vec![0.0; n] }
    }
    pub fn of(&mut self, x: &[f32]) -> Vec<f32> {
        let (re, im) = (&mut self.re, &mut self.im); for i in 0..self.n { re[self.back[i]] = (x.get(i).copied().unwrap_or(0.0) as f64 * self.win[i] as f64) as f32; } im.fill(0.0); let mut s = 2;
        while s <= self.n {
            for i in (0..self.n).step_by(s) { for k in 0..s / 2 {
                let w = k * self.n / s; let (a, b) = (i + k, i + k + s / 2); let (c, d) = (self.cos[w] as f64, self.sin[w] as f64); let tr = re[b] as f64 * c + im[b] as f64 * d; let ti = im[b] as f64 * c - re[b] as f64 * d;
                re[b] = (re[a] as f64 - tr) as f32; im[b] = (im[a] as f64 - ti) as f32; re[a] = (re[a] as f64 + tr) as f32; im[a] = (im[a] as f64 + ti) as f32;
            } } s *= 2;
        }
        std::iter::once(0.0).chain((1..self.n / 2).map(|i| (re[i] as f64).hypot(im[i] as f64) as f32)).collect()
    }
}
/// `toneOf(x)`: how high a tone is, in half steps (69 is the a of 440 Hz), or nothing when it is a noise.
pub fn tone_of(x: &[f32]) -> Option<f64> {
    let n = x.len() / 2; let most = n.min((RATE / 70.0) as usize); let least = (RATE / 1600.0) as usize; let mut d = vec![0f32; most + 1]; let mut sum = 0f64;
    for t in 1..=most { let mut s = 0f64; for (a, b) in x[..n].iter().zip(&x[t..]) { let q = *a as f64 - *b as f64; s += q * q; } sum += s; d[t] = if sum > 0.0 { (s * t as f64 / sum) as f32 } else { 1.0 }; }
    let mut t = least; while t < most && d[t] as f64 >= 0.15 { t += 1; } if t >= most { return None; } while t + 1 < most && d[t + 1] < d[t] { t += 1; }
    let (a, b, c) = (d[t - 1] as f64, d[t] as f64, d[t + 1] as f64); let e = a - 2.0 * b + c; let by = if e != 0.0 { (a - c) / (2.0 * e) } else { 0.0 }; Some(69.0 + 12.0 * (RATE / (t as f64 + by) / 440.0).log2())
}
