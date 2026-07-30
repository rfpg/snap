import { Interactable } from "SpectaclesInteractionKit.lspkg/Components/Interaction/Interactable/Interactable"

@component
export class ClickHandler extends BaseScriptComponent {
  onAwake() {
    this.createEvent("OnStartEvent").bind(() => {
      const interactable = (this.sceneObject.getComponent as any)(
        Interactable.getTypeName()
        ) as Interactable

      if (!interactable) {
        print("No Interactable found on " + this.sceneObject.name)
        return
      }

      interactable.onInteractorTriggerEnd.add(() => {
        print("BOX CLICKED!")
      })
    //   interactable.onInteractorTriggerEnd.add(() => {
    // // Toggle visibility
    // this.sceneObject.enabled = !this.sceneObject.enabled

    // // Or change scale
    // const t = this.sceneObject.getTransform()
    // t.setLocalScale(t.getLocalScale().uniformScale(1.2))

    // // Or rotate it
    // const rot = t.getLocalRotation()
    // t.setLocalRotation(rot.multiply(quat.fromEulerAngles(0, Math.PI / 4, 0)))
    // })
    interactable.onHoverEnter.add(() => {
  // Highlight it — change material color, scale up slightly, etc.
        print("Hovering")
    })
    interactable.onHoverExit.add(() => {
        print("Stopped hovering")
    })
    })
  }
}