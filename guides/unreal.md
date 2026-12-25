---
id: unreal
name: Unreal Editor
mac: UnrealEditor; Unreal Editor
win: UnrealEditor.exe
sites:
about: game engine and level editor for 3D
checked: 5.9, 2026-12-25
sources: https://dev.epicgames.com/documentation/en-us/unreal-engine/unreal-editor-interface, https://dev.epicgames.com/documentation/en-us/unreal-engine/viewport-controls-in-unreal-engine, https://dev.epicgames.com/documentation/en-us/unreal-engine/viewport-toolbar, https://dev.epicgames.com/documentation/en-us/unreal-engine/placing-actors-in-unreal-engine, https://dev.epicgames.com/documentation/en-us/unreal-engine/transforming-actors-in-unreal-engine, https://dev.epicgames.com/documentation/en-us/unreal-engine/actor-snapping-in-unreal-engine, https://dev.epicgames.com/documentation/en-us/unreal-engine/playing-and-simulating-in-unreal-engine, https://dev.epicgames.com/documentation/en-us/unreal-engine/content-browser-interface-in-unreal-engine, https://dev.epicgames.com/documentation/en-us/unreal-engine/nodes-in-unreal-engine, https://dev.epicgames.com/documentation/en-us/unreal-engine/creating-blueprint-classes-in-unreal-engine, https://dev.epicgames.com/documentation/en-us/unreal-engine/quick-start-guide-for-blueprints-visual-scripting-in-unreal-engine, https://dev.epicgames.com/documentation/en-us/unreal-engine/unreal-engine-material-editor-user-guide, https://dev.epicgames.com/documentation/en-us/unreal-engine/creating-landscapes-in-unreal-engine, https://dev.epicgames.com/documentation/en-us/unreal-engine/landscape-sculpt-mode-in-unreal-engine, https://dev.epicgames.com/documentation/en-us/unreal-engine/creating-animation-keyframes-in-unreal-engine, https://dev.epicgames.com/documentation/en-us/unreal-engine/packaging-your-project
---
- Outliner (upper right) lists the level, Details below it holds the settings of what is selected.
- Files: Content Drawer button at the lower left (ctrl+space). It closes when you click elsewhere; Dock in Layout keeps it open.
- Place: Create button in the main toolbar, or Window > Place Actors, search, then drag the shape, light or volume into the level.
- Own models: drag them from the Content Browser into the level.
- Move, rotate, scale: click the object, buttons above the view (w, e, r), drag an arrow, ring or handle. Z is up. `end` drops it onto the floor.
- Exact: Details > Transform, click the Location, Rotation or Scale field, type, `return`. The lock beside Scale keeps proportions.
- Snapping is on at first: its buttons and step sizes are in the toolbar above the view.
- See the selected object: pointer over the view, f. Look around: right-drag; right button held + w, a, s, d flies, wheel then sets the speed. alt+left-drag circles (option on a Mac).
- Dark or odd view: view mode button above the view > Lit.
- Try it: Play in the main toolbar, click into the view to give the game the mouse. Stop is beside it.
- [win] shift+f1 gets the mouse back from the game.
- [mac] shift+fn+f1 gets the mouse back from the game.
- Save: Save in the main toolbar for the level, Save All in the Content Browser for everything else. The bar at the bottom counts what is unsaved.
- Careful: letters move the camera or choose tools only while the view has the focus.

## blueprints
- Create: Content Browser > Add > Blueprint Class, choose the parent (Actor for a plain thing), name it, double-click it.
- From objects in the level: select them, Blueprints button in the main toolbar > Convert Selection to Blueprint Class.
- Inside: Components at the left, tabs Viewport and Event Graph in the middle, Details at the right.
- Add a node: right-click an empty place in the graph, type its name, click it. Dragging out of a pin into empty space lists only nodes that fit.
- Connect: drag from pin to pin. White lines are the order of steps, coloured ones carry values.
- Remove lines: alt+click the pin (option on a Mac). ctrl+drag moves them to another pin.
- Move the graph with right-drag, zoom with the wheel.
- Then Compile and Save, both in the toolbar of that window. Compile marks nodes with mistakes.
- Drag the Blueprint from the Content Browser into the level to use it.

## materials
- Create: Content Browser > Add > Material, name it, double-click it.
- The big node is the result: wire a colour or texture into Base Color, a number into Roughness or Metallic.
- Nodes: right-click the graph, type the name (Texture Sample, Constant), click it. Set its value in Details at the left.
- Press Apply or Save at the top: before that nothing changes in the level.
- Use it: drag the material from the Content Browser onto the object in the level.
- Pictures: Import in the Content Browser, then drag the picture into the material graph.
- Careful: after Apply the engine prepares the shader for a while and the object can look plain until then.

## landscape
- Mode menu at the left of the main toolbar > Landscape (shift+2). Back to normal: Selection (shift+1).
- Manage tab > New, set the size, Create.
- Sculpt tab: choose Sculpt, set brush size and strength in the panel, drag over the ground to raise it, shift+drag to lower it.
- Smooth, Flatten, Ramp, Erosion and Noise are tools in the same tab.
- Work in short strokes and look after each one; cmd+z or ctrl+z takes back a stroke.

## animation
- Cinematics button in the main toolbar > Add Level Sequence, name it, Save. Sequencer opens; later: Window > Cinematics > Sequencer.
- Add an object: drag it from the Outliner into the track list at the left of Sequencer.
- First key: drag the playhead to the start, select the object, press s. Move the playhead, move the object, press s again.
- One value only: the key button beside the property in Details, or the add key button on the track.
- Auto Key button in Sequencer: every change writes a key, but only on tracks that already have one.
- Play with the buttons at the bottom of Sequencer. Drag keys to change the timing.

## export
- Platforms in the main toolbar > the platform > Package Project, choose a folder. A small window at the lower right shows progress; Show Output Log tells what went wrong.
- Save everything first. Packaging takes long: wait for the message, do not start it twice.
- Start level and game name: Edit > Project Settings, search field at the top.
- Careful: a platform that is greyed out needs extra files to be installed. Ask the user.
