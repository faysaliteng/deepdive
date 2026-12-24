// For every page a run opens with (start.html, work.html), after its own `tell`.
// Whether this page is the window in front: the test begins only then, so that no picture of another window goes to an AI.
{ let was = null; const at = () => { const f = !document.hidden && document.hasFocus(); if (f !== was) { was = f; tell(f ? 'front' : 'behind'); } }; at(); setInterval(at, 200); }
