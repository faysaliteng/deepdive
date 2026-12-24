// Teaches the small network of src/icons.js. No library but the matrix product of the system (Accelerate or any CBLAS).
//   cc -O3 -ffast-math -o train train.c -framework Accelerate        (elsewhere: -lcblas -lm)
//   ./train samples.bin out.bin <meanings+1> <epochs> <c1> <c2> <c3>
// samples.bin: for each picture two bytes of its number and 24x24 bytes of ink (samples.js). out.bin: the weights as floats (pack.js makes the model of them).
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <math.h>
#include <stdint.h>
#include <fcntl.h>
#include <sys/mman.h>
#include <sys/stat.h>
#ifdef __APPLE__
#include <Accelerate/Accelerate.h>
#else
#include <cblas.h>
#endif
#define SIDE 24
#define REC (2 + SIDE * SIDE)
#define B 128
static uint64_t seed = 88172645463325252ull; static double rnd(void) { seed ^= seed << 13; seed ^= seed >> 7; seed ^= seed << 17; return (seed >> 11) / 9007199254740992.0; }
static double gauss(void) { return sqrt(-2 * log(rnd() + 1e-12)) * cos(6.283185307 * rnd()); }
typedef struct { int n; float *v, *g, *m, *s, decay; } Param; static Param params[32]; static int np = 0;
static Param *param(int n, float sd, float decay) { Param *p = &params[np++]; p->n = n; p->decay = decay; p->v = calloc(n, 4); p->g = calloc(n, 4); p->m = calloc(n, 4); p->s = calloc(n, 4); for (int i = 0; i < n; i++) p->v[i] = sd * gauss(); return p; }
// One step: 3x3 convolution, batch normalisation, cut off below zero, halved. Pictures lie as [channel][picture][y][x].
typedef struct { int in, out, side, half; Param *w, *a, *b; float *mean, *var, *col, *dcol, *z, *y, *o, *dz, *dy, *x; int *arg; float *mu, *sd; } Conv;
static Conv conv(int in, int out, int side, int half) { Conv c = { in, out, side, half }; int S = side * side * B; c.w = param(out * in * 9, sqrt(2.0 / (in * 9)), 1); c.a = param(out, 0, 0); c.b = param(out, 0, 0); for (int i = 0; i < out; i++) c.a->v[i] = 1; c.mean = calloc(out, 4); c.var = calloc(out, 4); for (int i = 0; i < out; i++) c.var[i] = 1; c.mu = calloc(out, 4); c.sd = calloc(out, 4);
  c.col = malloc((size_t)in * 9 * S * 4); c.dcol = malloc((size_t)in * 9 * S * 4); c.z = malloc((size_t)out * S * 4); c.y = malloc((size_t)out * S * 4); c.dz = malloc((size_t)out * S * 4); c.dy = malloc((size_t)out * S * 4); c.o = malloc((size_t)out * S * 4); c.arg = malloc((size_t)out * S * 4); return c; }
static float *conv_f(Conv *c, float *x, int learn) {
  int s = c->side, S = s * s * B, h = s / 2; c->x = x;
  for (int i = 0; i < c->in; i++) for (int k = 0; k < 9; k++) { int dy = k / 3 - 1, dx = k % 3 - 1; float *q = c->col + (size_t)(i * 9 + k) * S, *p = x + (size_t)i * S; for (int b = 0; b < B; b++) for (int y = 0; y < s; y++) { float *r = q + (b * s + y) * s; int yy = y + dy; if (yy < 0 || yy >= s) { memset(r, 0, s * 4); continue; } float *f = p + (b * s + yy) * s; for (int xx = 0; xx < s; xx++) { int u = xx + dx; r[xx] = u < 0 || u >= s ? 0 : f[u]; } } }
  cblas_sgemm(CblasRowMajor, CblasNoTrans, CblasNoTrans, c->out, S, c->in * 9, 1, c->w->v, c->in * 9, c->col, S, 0, c->z, S);
  for (int o = 0; o < c->out; o++) { float *z = c->z + (size_t)o * S, *y = c->y + (size_t)o * S; double m = 0, v = 0; if (learn) { for (int i = 0; i < S; i++) m += z[i]; m /= S; for (int i = 0; i < S; i++) v += (z[i] - m) * (z[i] - m); v /= S; c->mean[o] += 0.03 * (m - c->mean[o]); c->var[o] += 0.03 * (v - c->var[o]); } else { m = c->mean[o]; v = c->var[o]; } c->mu[o] = m; c->sd[o] = sqrt(v + 1e-5); float k = c->a->v[o] / c->sd[o], t = c->b->v[o] - m * k; for (int i = 0; i < S; i++) { float u = z[i] * k + t; y[i] = u > 0 ? u : 0; } }
  if (!c->half) return c->y;
  for (int o = 0; o < c->out; o++) for (int b = 0; b < B; b++) for (int y = 0; y < h; y++) for (int xx = 0; xx < h; xx++) { int i = ((o * B + b) * s + y * 2) * s + xx * 2, j = i; if (c->y[i + 1] > c->y[j]) j = i + 1; if (c->y[i + s] > c->y[j]) j = i + s; if (c->y[i + s + 1] > c->y[j]) j = i + s + 1; int q = ((o * B + b) * h + y) * h + xx; c->o[q] = c->y[j]; c->arg[q] = j; }
  return c->o;
}
static float *conv_b(Conv *c, float *d, int first) { // d: how the loss changes with what came out; returns the same for what went in
  int s = c->side, S = s * s * B, h = s / 2; float *dy = d; if (c->half) { memset(c->dy, 0, (size_t)c->out * S * 4); int n = c->out * B * h * h; for (int i = 0; i < n; i++) c->dy[c->arg[i]] = d[i]; dy = c->dy; }
  for (int o = 0; o < c->out; o++) { float *z = c->z + (size_t)o * S, *y = c->y + (size_t)o * S, *g = dy + (size_t)o * S, *dz = c->dz + (size_t)o * S; double a = 0, b = 0, sum = 0, dot = 0; float m = c->mu[o], sd = c->sd[o], A = c->a->v[o]; for (int i = 0; i < S; i++) { float t = y[i] > 0 ? g[i] : 0, n = (z[i] - m) / sd; dz[i] = t; a += t * n; b += t; } c->a->g[o] = a; c->b->g[o] = b; for (int i = 0; i < S; i++) { sum += dz[i]; dot += dz[i] * (z[i] - m) / sd; } sum /= S; dot /= S; for (int i = 0; i < S; i++) dz[i] = A / sd * (dz[i] - sum - dot * (z[i] - m) / sd); }
  cblas_sgemm(CblasRowMajor, CblasNoTrans, CblasTrans, c->out, c->in * 9, S, 1, c->dz, S, c->col, S, 0, c->w->g, c->in * 9); if (first) return NULL;
  cblas_sgemm(CblasRowMajor, CblasTrans, CblasNoTrans, c->in * 9, S, c->out, 1, c->w->v, c->in * 9, c->dz, S, 0, c->dcol, S); static float *back[8]; static int nb = 0; static Conv *who[8]; int w = 0; while (w < nb && who[w] != c) w++; if (w == nb) { who[nb] = c; back[nb++] = malloc((size_t)c->in * S * 4); } float *r = back[w]; memset(r, 0, (size_t)c->in * S * 4);
  for (int i = 0; i < c->in; i++) for (int k = 0; k < 9; k++) { int ddy = k / 3 - 1, dx = k % 3 - 1; float *q = c->dcol + (size_t)(i * 9 + k) * S, *p = r + (size_t)i * S; for (int b = 0; b < B; b++) for (int y = 0; y < s; y++) { int yy = y + ddy; if (yy < 0 || yy >= s) continue; float *f = p + (b * s + yy) * s, *e = q + (b * s + y) * s; for (int xx = dx < 0 ? 1 : 0; xx < s - (dx > 0); xx++) f[xx + dx] += e[xx]; } }
  return r;
}
int main(int argc, char **argv) {
  int K = atoi(argv[3]), epochs = atoi(argv[4]), C1 = atoi(argv[5]), C2 = atoi(argv[6]), C3 = atoi(argv[7]); double lr0 = argc > 8 ? atof(argv[8]) : 0.003, drop = argc > 9 ? atof(argv[9]) : 0.3;
  int fd = open(argv[1], O_RDONLY); struct stat st; fstat(fd, &st); long n = st.st_size / REC; uint8_t *data = mmap(0, st.st_size, PROT_READ, MAP_PRIVATE, fd, 0); int *order = malloc(n * 4); for (long i = 0; i < n; i++) order[i] = i;
  Conv l[4] = { conv(1, C1, 24, 1), conv(C1, C2, 12, 1), conv(C2, C3, 6, 0), conv(C3, C3, 6, 1) }; int nl = 4, F = C3 * 9; Param *w = param(K * F, 0.01, 1), *bias = param(K, 0, 0);
  float *x = malloc(B * SIDE * SIDE * 4), *f = malloc(B * F * 4), *df = malloc(B * F * 4), *out = malloc(B * K * 4), *dt = malloc(B * F * 4), *mask = malloc(B * F * 4); int y[B]; long steps = n / B, t = 0, all = steps * epochs;
  for (int e = 0; e < epochs; e++) {
    for (long i = n - 1; i > 0; i--) { long j = rnd() * (i + 1); int q = order[i]; order[i] = order[j]; order[j] = q; } double loss = 0, right = 0;
    for (long s = 0; s < steps; s++) {
      for (int b = 0; b < B; b++) { uint8_t *r = data + (long)order[s * B + b] * REC; y[b] = r[0] | r[1] << 8; int dx = (int)(rnd() * 3) - 1, dy = (int)(rnd() * 3) - 1; float k = 0.85 + 0.3 * rnd(); for (int yy = 0; yy < SIDE; yy++) for (int xx = 0; xx < SIDE; xx++) { int u = xx + dx, v = yy + dy; float q = u < 0 || v < 0 || u >= SIDE || v >= SIDE ? 0 : r[2 + v * SIDE + u] / 255.0f * k; x[(b * SIDE + yy) * SIDE + xx] = q > 1 ? 1 : q; } }
      float *h = x; for (int i = 0; i < nl; i++) h = conv_f(&l[i], h, 1);
      for (int b = 0; b < B; b++) for (int c = 0; c < C3; c++) for (int i = 0; i < 9; i++) { float m = rnd() < drop ? 0 : 1 / (1 - drop); mask[b * F + c * 9 + i] = m; f[b * F + c * 9 + i] = h[(c * B + b) * 9 + i] * m; }
      cblas_sgemm(CblasRowMajor, CblasNoTrans, CblasTrans, B, K, F, 1, f, F, w->v, F, 0, out, K); const float eps = 0.05;
      for (int b = 0; b < B; b++) { float *o = out + b * K, max = -1e9; int top = 0; for (int i = 0; i < K; i++) { o[i] += bias->v[i]; if (o[i] > max) { max = o[i]; top = i; } } double sum = 0; for (int i = 0; i < K; i++) sum += o[i] = exp(o[i] - max); right += top == y[b]; for (int i = 0; i < K; i++) { o[i] /= sum; float want = (i == y[b] ? 1 - eps : 0) + eps / K; if (i == y[b]) loss -= log(o[i] + 1e-9); o[i] = (o[i] - want) / B; } }
      cblas_sgemm(CblasRowMajor, CblasTrans, CblasNoTrans, K, F, B, 1, out, K, f, F, 0, w->g, F); memset(bias->g, 0, K * 4); for (int b = 0; b < B; b++) for (int i = 0; i < K; i++) bias->g[i] += out[b * K + i];
      cblas_sgemm(CblasRowMajor, CblasNoTrans, CblasNoTrans, B, F, K, 1, out, K, w->v, F, 0, df, F); for (int b = 0; b < B; b++) for (int c = 0; c < C3; c++) for (int i = 0; i < 9; i++) dt[(c * B + b) * 9 + i] = df[b * F + c * 9 + i] * mask[b * F + c * 9 + i];
      float *d = dt; for (int i = nl - 1; i >= 0; i--) d = conv_b(&l[i], d, i == 0);
      t++; double warm = t < 300 ? t / 300.0 : 1, lr = lr0 * warm * 0.5 * (1 + cos(3.14159265 * t / all)), c1 = 1 - pow(0.9, t), c2 = 1 - pow(0.999, t);
      for (int p = 0; p < np; p++) { Param *q = &params[p]; for (int i = 0; i < q->n; i++) { float g = q->g[i]; q->m[i] += 0.1f * (g - q->m[i]); q->s[i] += 0.001f * (g * g - q->s[i]); q->v[i] -= lr * (q->m[i] / c1 / (sqrtf(q->s[i] / c2) + 1e-8f) + q->decay * 0.02f * q->v[i]); } }
    }
    printf("epoch %d loss %.3f right %.1f%%\n", e + 1, loss / (steps * B), 100 * right / (steps * B)); fflush(stdout);
  }
  FILE *o = fopen(argv[2], "wb"); int head[4] = { K, C1, C2, C3 }; fwrite(head, 4, 4, o); // the normalisation is folded into the weights
  for (int i = 0; i < nl; i++) { Conv *c = &l[i]; for (int k = 0; k < c->out; k++) { float a = c->a->v[k] / sqrtf(c->var[k] + 1e-5f); for (int j = 0; j < c->in * 9; j++) c->w->v[k * c->in * 9 + j] *= a; c->b->v[k] -= c->mean[k] * a; } fwrite(c->w->v, 4, c->w->n, o); fwrite(c->b->v, 4, c->out, o); }
  fwrite(w->v, 4, w->n, o); fwrite(bias->v, 4, K, o); fclose(o); return 0;
}
