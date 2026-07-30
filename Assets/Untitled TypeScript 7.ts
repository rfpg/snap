@component
export class GrabFeedback extends BaseScriptComponent {
    @input visual: SceneObject; // a glow/outline child object

    onAwake() {
        const manip = this.getSceneObject().getComponent(
            "Component.ScriptComponent"
        ); // or import InteractableManipulation type from SIK
        // Use SIK's onManipulationStart / onManipulationEnd events
    }
}