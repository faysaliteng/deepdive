---
id: blender
name: Blender
mac: Blender
win: blender.exe
sites:
about: 3D modelling, sculpting, animation, rendering
checked: 5.3.1, 2026-12-25
sources: https://github.com/blender/blender/blob/v5.3.1/scripts/presets/keyconfig/keymap_data/blender_default.py, https://github.com/blender/blender/blob/v5.3.1/scripts/startup/bl_ui/space_view3d.py, https://github.com/blender/blender/blob/v5.3.1/scripts/startup/bl_ui/space_toolsystem_toolbar.py, https://github.com/blender/blender/blob/v5.3.1/scripts/startup/bl_ui/space_topbar.py, https://github.com/blender/blender/blob/v5.3.1/scripts/startup/bl_ui/space_time.py, https://github.com/blender/blender/blob/v5.3.1/scripts/startup/bl_ui/properties_data_mesh.py, https://github.com/blender/blender/blob/v5.3.1/scripts/startup/bl_ui/properties_material.py, https://github.com/blender/blender/blob/v5.3.1/scripts/startup/bl_ui/properties_output.py, https://github.com/blender/blender/blob/v5.3.1/source/blender/editors/space_view3d/view3d_gizmo_navigate.cc, https://github.com/blender/blender/blob/v5.3.1/scripts/modules/bpy_extras/anim_utils.py, https://github.com/blender/blender/blob/v5.3.1/source/blender/makesrna/intern/rna_action.cc
---
- Splash in front: `escape`, or click beside it.
- Keys act on the area under the mouse pointer: move the pointer over the 3D view, timeline or node area first.
- Add: Add menu above the 3D view (shift+a). Exact size and detail right after, in the box at the lower left of the view (f9).
- Move, Rotate, Scale: icons at the left (t shows the bar), then drag a coloured arrow, ring or box handle.
- Exact: n opens the sidebar, Item tab: click a Location, Rotation, Scale or Dimensions field, type, `return`. Or g, r, s, then x, y or z, a number, `return`.
- Number fields: click and type, drag sideways to slide, `tab` to the next one.
- View: drag the axis ball at the top right to turn, click its X, Y or Z to look along it; hand and magnifier beside it. Or View > Viewpoint, View > Frame Selected. Wheel zooms.
- Without a numpad the number keys do NOT change the view.
- Mode menu (Object, Edit, Sculpt) is at the upper left of the view; `tab` switches Object and Edit Mode.
- Shading: the four round buttons at the upper right; colours of materials show only in the last two.
- Settings: Properties at the lower right, one icon per tab (hover for its name). The tabs depend on the selected object.
- f3 searches every menu command. cmd+z or ctrl+z undoes.
- Save: File > Save As. In the file window type the name at the bottom; the path field at the top takes a whole folder path; the button at the lower right confirms.
- Careful: `escape` or a right-click ends a move that hangs on the pointer. x asks before deleting, `delete` does not. Menus missing above the view: another mode is on.

## modelling
- Block out with Add > Mesh, then place and stretch with the Move and Scale handles. Object > Duplicate Objects (shift+d), click to drop.
- Edit Mode (`tab`): the three small icons beside the mode menu, or 1, 2, 3, choose vertices, edges, faces. Click selects, shift+click adds, a drag boxes, alt+click takes a loop.
- Edit tools at the left: Extrude Region (e), Inset Faces (i), Bevel (ctrl+b), Loop Cut (ctrl+r), Knife (k). Select a face, pick the tool, drag its handle; exact value in the box at the lower left.
- Smooth shape: Properties > Modifiers (wrench) > Add Modifier > Generate > Subdivision Surface; then Object > Shade Smooth. Mirror, Array, Solidify and Boolean are in the same menu.
- Sculpt Mode: pick a brush in the brush shelf, set Size and Strength with the sliders above the view, then drag over the mesh. Ctrl+drag digs in, shift+drag smooths, f then move and click sets the size. Grab pulls large shapes. A mesh with few faces barely changes: ctrl+r remeshes, r sets its voxel size.
- Join parts: select, Object > Join (ctrl+j). Parent instead: Object > Parent.
- Careful: an object stretched in Object Mode gets uneven bevels; Object > Apply > Scale first.

## materials
- Select the object, Properties > Material tab (ball icon), New. In Surface click the Base Color swatch and pick; drag Metallic, Roughness, Alpha; Emission has Color and Strength.
- See it: third (Material Preview) or fourth (Rendered) button at the upper right of the 3D view.
- Image on it: click the small yellow dot left of the Base Color swatch, choose Image Texture, then the folder button (Open) that appears, and pick the file.
- The picture needs a UV map: Edit Mode, a selects all, UV menu (u) > Smart UV Project or Unwrap. Added basic shapes have one already.
- Several colours on one mesh: + beside the material list, New, then in Edit Mode select the faces and press Assign.
- Nodes: Shading workspace tab at the top. Add menu (shift+a) with search; drag from a round socket to another to connect; ctrl+right-drag cuts wires; x deletes; `home` shows all.
- Background light: Properties > World tab, Color and Strength.
- Lamps: Add > Light > Point, Sun, Spot or Area; Power, Color and Radius are in the green lamp tab of Properties.
- Careful: nothing changes in Solid shading. The material goes to the active object only.

## animation
- Move the timeline (bottom) to a frame: drag the blue playhead or type in the Current Frame field. Start and End are at its right.
- Set a key: change the value, then click the small dot right of the field in Properties > Object tab; it turns into a diamond. Next frame, new value, click again. Shortcut: pointer on the field, i. Over the 3D view i keys the selected object.
- Auto Keying: the round record button in the timeline header; every later move sets a key. Switch it off when done.
- Play: the arrow in the timeline header or `space`; `left` and `right` step one frame, `up` and `down` jump between keys.
- Drag the diamonds in the timeline to change timing; right-click them > Interpolation Mode > Linear, Bezier, Constant.
- Shape keys (faces, morphs): Properties > Data tab (green) > Shape Keys, + once for Basis, + again for Key 1. With Key 1 chosen go to Edit or Sculpt Mode, change the shape, return to Object Mode, drag Value from 0 to 1 and key it with its dot.
- Follow a path or target: Properties > Constraints tab > Add Object Constraint.
- Careful: a field that is yellow has a key here, green has keys elsewhere; a change without a new key is lost on the next frame.

## render
- Camera: look at the scene as wanted, then View > Align View > Align Active Camera to View (ctrl+alt+numpad 0). The camera button beside the axis ball shows its picture. No camera: Add > Camera.
- Engine: Properties > Render tab > Render Engine: EEVEE is quick, Cycles is slower and more exact. Lower Max Samples for a test.
- Size and length: Output tab (printer icon) > Format: Resolution X, Y, %, Frame Rate; Frame Range: Frame Start, End.
- Still: Render > Render Image (f12). It opens in its own window and is NOT saved: there Image > Save As, choose the folder, name, button at the lower right.
- Film: Output tab > Output: switch it on in its header, click the folder button for the place, Media Type Video, then Encoding > Container MPEG-4, Video Codec H.264. Render > Render Animation (ctrl+f12), then Render > View Animation.
- `escape` in the render window stops it.
- Dark picture: no lamp, or the light is hidden for renders (camera icon in the Outliner).
- Careful: render one frame and look at it before a long film. Existing files are replaced while Overwrite is on.

## scripting
Only when the user asks for a script or the job cannot be done by hand.
- `escape` closes the splash. Pointer over the 3D view, shift+f11 turns it into the text editor; shift+f5 brings the view back. Or the Scripting workspace tab.
- New button (alt+n), paste the whole code; typed line breaks indent by themselves and spoil it. Run: the arrow button or alt+p. Success shows nothing; an error pops up and marks the line.
- Console: shift+f4. C is bpy.context, D is bpy.data; it shows print output. After pasting several lines press `return`.
- Operators need the right mode and area, or fail with "context is incorrect": use bpy.data, or context.temp_override.
Changed from 4.x to 5.x:
- action.fcurves is gone: curves sit in a channelbag, bpy_extras.anim_utils.action_ensure_channelbag_for_slot(action, slot).fcurves. keyframe_insert still works.
- Engine name BLENDER_EEVEE, no longer BLENDER_EEVEE_NEXT.
- scene.node_tree is now scene.compositing_node_group. use_nodes is always on.
- Film: image_settings.media_type = 'VIDEO' before file_format = 'FFMPEG'.
- Sequencer: strips, not sequences. bgl is gone, use gpu. eevee.use_gtao is gone.
