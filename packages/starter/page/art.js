// The drawings, with no rules. A small example to replace.
window.Art = {
  // x, y: the middle of its foot. time: in seconds, for the flame
  candle(g, { x, y, size, burning, time, calm }) {
    g.save();
    g.translate(x, y);
    g.scale(size, size);
    g.lineWidth = 3;
    g.strokeStyle = "#5b3b46";
    g.fillStyle = "#f1dfc0";
    g.beginPath();
    g.roundRect(-15, -70, 30, 70, 5);
    g.fill();
    g.stroke();
    g.beginPath();
    g.moveTo(0, -70);
    g.lineTo(0, -79);
    g.stroke();
    if (burning) {
      const sway = calm ? 0 : Math.sin(time * 7 + x) * 1.5;
      g.fillStyle = "#f7a93b";
      g.beginPath();
      g.moveTo(sway, -112);
      g.quadraticCurveTo(15, -88, 0, -77);
      g.quadraticCurveTo(-15, -88, sway, -112);
      g.fill();
      g.fillStyle = "#fff0b8";
      g.beginPath();
      g.ellipse(0, -85, 4, 7, 0, 0, 7);
      g.fill();
    }
    g.restore();
  },
};
