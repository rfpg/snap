/**
 * CubeBehavior.ts
 *
 * Attach to each grabbable cube. Handles physics handoff during SIK
 * grab manipulation, plus optional visual feedback toggle.
 *
 * Required components on the same SceneObject:
 *   - BodyComponent (Physics)              — Type: Dynamic
 *   - SIK Interactable
 *   - SIK InteractableManipulation
 *
 * Inspector inputs:
 *   - manipulation: drag the InteractableManipulation script component
 *                   from this SceneObject into this slot
 *   - visual:       (optional) child SceneObject (e.g., glow shell) to
 *                   enable while grabbed
 */
@component
export class CubeBehavior extends BaseScriptComponent {
    @input("Component.ScriptComponent") manipulation: any;
    @input @allowUndefined visual: SceneObject = null;

    private body: BodyComponent;

    onAwake() {
        // --- Resolve the Body Component on this SceneObject ---
        this.body = this.getSceneObject().getComponent("Physics.BodyComponent");
        if (!this.body) {
            print("CubeBehavior ERROR: no Physics.BodyComponent on " +
                  this.getSceneObject().name);
            return;
        }

        // --- Validate the manipulation reference ---
        if (!this.manipulation ||
            !this.manipulation.onManipulationStart ||
            !this.manipulation.onManipulationEnd) {
            print("CubeBehavior ERROR: manipulation input not assigned or " +
                  "missing onManipulationStart/End on " +
                  this.getSceneObject().name +
                  ". Drag the InteractableManipulation component into " +
                  "the 'manipulation' slot in the Inspector.");
            return;
        }

        // --- Initial visual state ---
        if (this.visual) this.visual.enabled = false;

        // --- Wire grab events ---
        this.manipulation.onManipulationStart.add(() => this.onGrabStart());
        this.manipulation.onManipulationEnd.add(() => this.onGrabEnd());

        print("CubeBehavior: initialized on " + this.getSceneObject().name);
    }

    private onGrabStart() {
        // Show grab visual.
        if (this.visual) this.visual.enabled = true;

        // Make the body kinematic so SIK's transform override drives motion
        // cleanly without the physics solver fighting it.
        this.body.dynamic = false;
    }

    private onGrabEnd() {
        // Hide grab visual.
        if (this.visual) this.visual.enabled = false;

        // Return to dynamic simulation and clear residual motion so the cube
        // doesn't fly off from velocity accumulated during the grab.
        this.body.dynamic = true;
        this.body.velocity = new vec3(0, 0, 0);
        this.body.angularVelocity = new vec3(0, 0, 0);
    }
}