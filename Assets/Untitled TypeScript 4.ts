@component
export class TowerChecker extends BaseScriptComponent {
    @input cube1: SceneObject;
    @input cube2: SceneObject;
    @input cube3: SceneObject;

    @input
    @widget(new SliderWidget(0.01, 0.15, 0.005))
    xzTolerance: number = 0.06;

    @input
    @widget(new SliderWidget(0.03, 0.20, 0.005))
    yStackSpacing: number = 0.10;

    @input @allowUndefined successObject: SceneObject = null;

    private targetOrder: SceneObject[] = [];
    private hasWon: boolean = false;
    private checkInterval: number = 0;

    onAwake() {
        // Validate every input before we touch anything in update
        if (!this.cube1 || !this.cube2 || !this.cube3) {
            print("TowerChecker ERROR: one or more cube inputs not assigned in Inspector");
            return;
        }
        print("TowerChecker: initialized OK");

        this.targetOrder = [this.cube3, this.cube2, this.cube1];
        if (this.successObject) this.successObject.enabled = false;

        this.createEvent("UpdateEvent").bind(() => this.tick());
    }

    private tick() {
        if (this.hasWon) return;
        // Throttle to ~5 Hz — stacking doesn't need 60 Hz checks
        this.checkInterval += getDeltaTime();
        if (this.checkInterval < 0.2) return;
        this.checkInterval = 0;

        try {
            this.checkStack();
        } catch (e) {
            print("TowerChecker tick error: " + e);
        }
    }

    private checkStack() {
        const cubes = [this.cube1, this.cube2, this.cube3];
        const positions = cubes.map(c => c.getTransform().getWorldPosition());

        const indexed = cubes.map((c, i) => ({ cube: c, pos: positions[i] }));
        indexed.sort((a, b) => a.pos.y - b.pos.y);

        const bottom = indexed[0].pos;
        for (let i = 1; i < indexed.length; i++) {
            const dx = indexed[i].pos.x - bottom.x;
            const dz = indexed[i].pos.z - bottom.z;
            if (Math.sqrt(dx * dx + dz * dz) > this.xzTolerance) return;
        }

        for (let i = 1; i < indexed.length; i++) {
            const dy = indexed[i].pos.y - indexed[i - 1].pos.y;
            if (dy < this.yStackSpacing * 0.5 || dy > this.yStackSpacing * 2.0) return;
        }

        for (let i = 0; i < 3; i++) {
            if (indexed[i].cube !== this.targetOrder[i]) return;
        }

        this.win();
    }

    private win() {
        this.hasWon = true;
        if (this.successObject) this.successObject.enabled = true;
        print("Tower complete: 3-2-1 from bottom to top!");
    }
}