import { Interactable } from "SpectaclesInteractionKit.lspkg/Components/Interaction/Interactable/Interactable"
import { InteractorEvent } from "SpectaclesInteractionKit.lspkg/Core/Interactor/InteractorEvent"

@component
export class ClickHandler extends BaseScriptComponent {
  onAwake() {
    this.createEvent("OnStartEvent").bind(() => {
      const interactable = this.sceneObject.getComponent(Interactable.getTypeName()) as Interactable
      interactable.onInteractorTriggerEnd.add((event: InteractorEvent) => {
        print("Clicked!")
        // toggle visibility, swap a texture, play audio, advance a checklist, etc.
      })
    })
  }
}
