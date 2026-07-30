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

    @input introAudio: AudioComponent;
    @input failAudio: AudioComponent;
    @input winAudio: AudioComponent;

    @input @allowUndefined successObject: SceneObject = null;

    @input
    @widget(new SliderWidget(0.0, 3.0, 0.1))
    introDelay: number = 0.5;

    private targetOrder: SceneObject[] = [];
    private hasWon: boolean = false;
    private stackedFrames: number = 0;
    private firedThisStack: boolean = false;
    private checkInterval: number = 0;
    private readonly REQUIRED_FRAMES = 3; // ~0.6s of stable stacking before firing

    onAwake() {
        if (!this.cube1 || !this.cube2 || !this.cube3) {
            print("TowerChecker ERROR: cube inputs not assigned");
            return;
        }
        print("TowerChecker: initialized OK");

        this.targetOrder = [this.cube3, this.cube2, this.cube1];
        if (this.successObject) this.successObject.enabled = false;

        // Intro plays once on start, after a brief settle delay
        const intro = this.createEvent("DelayedCallbackEvent");
        intro.bind(() => {
            if (this.introAudio) this.introAudio.play(1);
            else print("TowerChecker: introAudio not assigned");
        });
        intro.reset(this.introDelay);

        this.createEvent("UpdateEvent").bind(() => this.tick());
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
        const cubes = [this.cube1, this.cube2, this.cube3];
        const positions = cubes.map(c => c.getTransform().getWorldPosition());
        const indexed = cubes.map((c, i) => ({ cube: c, pos: positions[i] }));
        indexed.sort((a, b) => a.pos.y - b.pos.y);

        const isStacked = this.isStackGeometry(indexed);

        if (isStacked) {
            this.stackedFrames++;
            if (this.stackedFrames >= this.REQUIRED_FRAMES && !this.firedThisStack) {
                this.firedThisStack = true;
                if (this.isCorrectOrder(indexed)) this.win();
                else this.fail();
            }
        } else {
            // Stack broken — reset latch so next stack can fire again
            this.stackedFrames = 0;
            this.firedThisStack = false;
        }
    }

    private isStackGeometry(indexed: {cube: SceneObject, pos: vec3}[]): boolean {
        const bottom = indexed[0].pos;
        for (let i = 1; i < indexed.length; i++) {
            const dx = indexed[i].pos.x - bottom.x;
            const dz = indexed[i].pos.z - bottom.z;
            if (Math.sqrt(dx * dx + dz * dz) > this.xzTolerance) return false;
        }
        for (let i = 1; i < indexed.length; i++) {
            const dy = indexed[i].pos.y - indexed[i - 1].pos.y;
            if (dy < this.yStackSpacing * 0.5 || dy > this.yStackSpacing * 2.0) return false;
        }
        return true;
    }

    private isCorrectOrder(indexed: {cube: SceneObject, pos: vec3}[]): boolean {
        for (let i = 0; i < 3; i++) {
            if (indexed[i].cube !== this.targetOrder[i]) return false;
        }
        return true;
    }

    private win() {
        this.hasWon = true;
        if (this.successObject) this.successObject.enabled = true;
        if (this.winAudio) this.winAudio.play(1);
        print("WIN: 3-2-1 from bottom to top");
    }

    private fail() {
        if (this.failAudio) this.failAudio.play(1);
        print("FAIL: stacked but wrong order");
    }
}