package com.swoopdive.app.phone

import android.content.Context
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.ColorFilter
import android.graphics.LinearGradient
import android.graphics.Paint
import android.graphics.PixelFormat
import android.graphics.RadialGradient
import android.graphics.RectF
import android.graphics.Shader
import android.graphics.drawable.Drawable
import android.graphics.drawable.GradientDrawable
import android.graphics.drawable.RippleDrawable
import android.content.res.ColorStateList
import android.view.View
import android.widget.TextView

/** Blue glass, as in SwoopDive on the computer (app/ui/style.css): deep blue that lets a little through, a light edge at the top, one bright colour. */
object Glass {
    val INK = Color.rgb(240, 248, 255); val SOFT = Color.rgb(195, 217, 236); val SEA = Color.rgb(139, 224, 255); val ON_SEA = Color.rgb(4, 36, 58)
    val GOOD = Color.rgb(143, 240, 196); val BAD = Color.rgb(255, 194, 187); val ASK = Color.rgb(255, 214, 138); val RING = Color.rgb(95, 211, 255)
    private val LINE = Color.argb(61, 160, 220, 255); private val EDGE = Color.argb(107, 160, 220, 255); private val LIGHT = Color.argb(87, 225, 245, 255)
    val FIELD = Color.argb(107, 2, 12, 30)

    fun dp(c: Context, v: Float) = (v * c.resources.displayMetrics.density + 0.5f).toInt()

    /** A pane. [solid]: for a whole page, with nothing behind it. */
    class Pane(private val round: Float, private val solid: Boolean) : Drawable() {
        private val p = Paint(Paint.ANTI_ALIAS_FLAG); private val r = RectF()
        override fun draw(c: Canvas) {
            r.set(bounds); val w = r.width(); val h = r.height(); if (w <= 0 || h <= 0) return
            p.style = Paint.Style.FILL
            val a = if (solid) 255 else 222
            p.shader = LinearGradient(r.left, r.top, r.left + w * 0.3f, r.bottom, if (solid) Color.rgb(11, 50, 108) else Color.argb(a, 8, 38, 92), if (solid) Color.rgb(5, 26, 64) else Color.argb(a, 3, 20, 56), Shader.TileMode.CLAMP); c.drawRoundRect(r, round, round, p)
            p.shader = RadialGradient(r.left + w * 0.12f, r.top, maxOf(w, h) * 0.8f, Color.argb(40, 70, 185, 250), Color.TRANSPARENT, Shader.TileMode.CLAMP); c.drawRoundRect(r, round, round, p)
            p.shader = LinearGradient(r.left, r.bottom, r.right, r.top, intArrayOf(0, Color.argb(10, 205, 238, 255), Color.argb(10, 205, 238, 255), 0), floatArrayOf(0.35f, 0.47f, 0.53f, 0.6f), Shader.TileMode.CLAMP); c.drawRoundRect(r, round, round, p)
            if (round > 0) { // the edge, lighter at the top
                p.style = Paint.Style.STROKE; p.strokeWidth = 2f; r.inset(1f, 1f)
                p.shader = LinearGradient(0f, r.top, 0f, r.bottom, intArrayOf(Color.argb(150, 225, 245, 255), EDGE, LINE), floatArrayOf(0f, 0.25f, 1f), Shader.TileMode.CLAMP); c.drawRoundRect(r, round, round, p)
            }
        }
        override fun setAlpha(alpha: Int) {} override fun setColorFilter(f: ColorFilter?) {}
        @Deprecated("Deprecated in Java") override fun getOpacity() = PixelFormat.TRANSLUCENT
    }

    fun card(c: Context) = GradientDrawable().apply { cornerRadius = dp(c, 16f).toFloat(); setColor(Color.argb(20, 150, 210, 255)); setStroke(dp(c, 1f), LINE) }
    fun field(c: Context) = GradientDrawable().apply { cornerRadius = dp(c, 12f).toFloat(); setColor(FIELD); setStroke(dp(c, 1f), EDGE) }
    private fun pressed(d: Drawable) = RippleDrawable(ColorStateList.valueOf(Color.argb(70, 225, 245, 255)), d, null)

    enum class Look { MAIN, PLAIN, STOP, QUIET, CHOSEN }
    fun dress(v: TextView, look: Look, small: Boolean = false) {
        val c = v.context; val g = GradientDrawable().apply { cornerRadius = dp(c, if (small) 11f else 13f).toFloat() }
        when (look) {
            Look.MAIN -> { g.orientation = GradientDrawable.Orientation.TOP_BOTTOM; g.colors = intArrayOf(Color.rgb(155, 232, 255), Color.rgb(76, 195, 245)); v.setTextColor(ON_SEA) }
            Look.PLAIN -> { g.setColor(Color.argb(26, 150, 210, 255)); g.setStroke(dp(c, 1f), EDGE); v.setTextColor(INK) }
            Look.STOP -> { g.setColor(Color.argb(40, 255, 120, 110)); g.setStroke(dp(c, 1f), BAD); v.setTextColor(BAD) }
            Look.QUIET -> { g.setColor(Color.TRANSPARENT); v.setTextColor(SOFT) }
            Look.CHOSEN -> { g.setColor(Color.argb(64, 110, 205, 255)); g.setStroke(dp(c, 1f), SEA); v.setTextColor(INK) }
        }
        v.background = pressed(g); v.isAllCaps = false; v.stateListAnimator = null; v.minWidth = 0; v.minimumWidth = 0; v.minHeight = dp(c, if (small) 36f else 46f); v.minimumHeight = v.minHeight
        v.setPadding(dp(c, if (small) 12f else 18f), 0, dp(c, if (small) 12f else 18f), 0); v.gravity = android.view.Gravity.CENTER; v.textSize = if (small) 13.5f else 15.5f
        v.typeface = android.graphics.Typeface.create("sans-serif-medium", android.graphics.Typeface.NORMAL)
    }
    fun gone(v: View, gone: Boolean) { val x = if (gone) View.GONE else View.VISIBLE; if (v.visibility != x) v.visibility = x }
}
