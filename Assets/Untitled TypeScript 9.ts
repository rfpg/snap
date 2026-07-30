/**
 * TowerChecker.ts — direct-comparison version
 *
 * Win condition: cube1 (label "1") is above cube2 (label "2"),
 * which is above cube3 (label "3"), all within a generous
 * vertical column (XZ tolerance) and with at least minYSpacing
 * separating each pair vertically.
 *
 * Fail: cubes are vertically arranged with similar geometry but
 * in any other order.
 *
 * Idle: cubes too far apart horizontally or vertically — no event.
 *
 * Attach to GameLogic. Wire 3 cubes + 3 audio components in Inspector.
 */
@component
export class TowerChecker extends BaseScriptComponent {
    @input cube1: SceneObject; // label "1" — should end up on TOP
    @input cube2: SceneObject; // label "2" — middle
    @input cube3: SceneObject; // label "3" — should end up on BOTTOM

    @input
    @widget(new SliderWidget(1, 50, 0.5))
    xzTolerance: number = 15; // generous horizontal alignment

    @input
    @widget(new SliderWidget(1, 30, 0.5))
    minYSpacing: number = 3; // minimum vertical gap to count as stacked

    @input introAudio: AudioComponent;
    @input failAudio: AudioComponent;
    @input winAudio: AudioComponent;

    @input
    @widget(new SliderWidget(0.0, 3.0, 0.1))
    introDelay: number = 0.5;

    @input @allowUndefined successObject: SceneObject = null;

    private hasWon: boolean = false;
    private firedThisStack: boolean = false;
    private checkInterval: number = 0;

    onAwake() {
        print("TowerChecker: onAwake running");

        if (!this.cube1 || !this.cube2 || !this.cube3) {
            print("TowerChecker ERROR: cube inputs not assigned");
            return;
        }
        print("TowerChecker: cubes wired OK");

        if (this.successObject) this.successObject.enabled = false;

        const intro = this.createEvent("DelayedCallbackEvent");
        intro.bind(() => {
            if (this.introAudio) {
                this.introAudio.play(1);
                print("TowerChecker: intro audio fired");
            }
        });
        intro.reset(this.introDelay);

        this.createEvent("UpdateEvent").bind(() => this.tick());
        print("TowerChecker: update loop bound");
    }

    private tick() {
        if (this.hasWon) return;
        this.checkInterval += getDeltaTime();
        if (this.checkInterval < 0.2) return;
        this.checkInterval = 0;

        try {
            this.evaluate();
        } catch (e) {
            print("TowerChecker tick error: " + e);
        }
    }

    private evaluate() {
        const p1 = this.cube1.getTransform().getWorldPosition();
        const p2 = this.cube2.getTransform().getWorldPosition();
        const p3 = this.cube3.getTransform().getWorldPosition();

        // All three pairs must be horizontally close (same vertical column).
        const xz12 = this.horizontalDist(p1, p2);
        const xz23 = this.horizontalDist(p2, p3);
        const xz13 = this.horizontalDist(p1, p3);

        const aligned =
            xz12 <= this.xzTolerance &&
            xz23 <= this.xzTolerance &&
            xz13 <= this.xzTolerance;

        // Vertical deltas (positive means first is above second).
        const dy12 = p1.y - p2.y;
        const dy23 = p2.y - p3.y;

        // Must have meaningful vertical separation between each pair.
        const separated =
            Math.abs(dy12) >= this.minYSpacing &&
            Math.abs(dy23) >= this.minYSpacing;

        const isStacked = aligned && separated;

        print("STACK | dy12: " + dy12.toFixed(1) +
              " | dy23: " + dy23.toFixed(1) +
              " | xz12: " + xz12.toFixed(1) +
              " | xz23: " + xz23.toFixed(1) +
              " | stacked: " + isStacked);

        if (isStacked) {
            if (!this.firedThisStack) {
                this.firedThisStack = true;
                // Correct order: 1 above 2, and 2 above 3.
                if (dy12 > 0 && dy23 > 0) this.win();
                else this.fail();
            }
        } else {
            // Stack broken — allow next stack to fire again.
            this.firedThisStack = false;
        }
    }

    private horizontalDist(a: vec3, b: vec3): number {
        const dx = a.x - b.x;
        const dz = a.z - b.z;
        return Math.sqrt(dx * dx + dz * dz);
    }

    private win() {
        this.hasWon = true;
        if (this.successObject) this.successObject.enabled = true;
        if (this.winAudio) this.winAudio.play(1);
        print("WIN: 1 above 2 above 3");
    }

    private fail() {
        if (this.failAudio) this.failAudio.play(1);
        print("FAIL: stacked in wrong order");
    }
}
