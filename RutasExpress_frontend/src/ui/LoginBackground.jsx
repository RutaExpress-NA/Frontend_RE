import { memo, useEffect, useRef } from "react";
import { buildTimeline } from "./loginScene";

import houseA from "../assets/login/house-a.svg";
import houseB from "../assets/login/house-b.svg";
import motoBody from "../assets/login/moto-body.svg";
import motoShadow from "../assets/login/moto-shadow.svg";
import motoWheels from "../assets/login/moto-ruedas.svg?raw";
import noti from "../assets/login/noti.svg";
import cloudsImg from "../assets/login/clouds.svg";
import farImg from "../assets/login/skyline-far.svg";
import midImg from "../assets/login/skyline-mid.svg";
import bushesImg from "../assets/login/bushes.svg";
import groundImg from "../assets/login/ground.svg";

const TILE_LAYERS = [
    { key: "clouds", img: cloudsImg, ratio: 1600 / 200, factor: 0, drift: true },
    { key: "far", img: farImg, ratio: 1200 / 420, factor: 0.25 },
    { key: "mid", img: midImg, ratio: 1500 / 520, factor: 0.5 },
    { key: "bushes", img: bushesImg, ratio: 900 / 180, factor: 1 },
    { key: "ground", img: groundImg, ratio: 800 / 240, factor: 1 },
];
const CLOUD_SPEED = 14;
const WHEEL_RADIUS_RATIO = 198.587 / 1542;

function writeTransform(el, cache, key, value) {
    if (cache[key] === value) return;
    cache[key] = value;
    el.style.transform = value;
}

function LoginBackgroundBase() {
    const rootRef = useRef(null);

    useEffect(() => {
        const root = rootRef.current;
        if (!root) return undefined;

        const layers = TILE_LAYERS.map((layer) => ({
            ...layer,
            el: root.querySelector(`[data-layer="${layer.key}"]`),
            tw: 0,
        }));
        const houseLeft = root.querySelector('[data-house="left"]');
        const houseRight = root.querySelector('[data-house="right"]');
        const moto = root.querySelector("[data-moto]");
        const shadow = root.querySelector("[data-shadow]");
        const bike = root.querySelector("[data-bike]");
        const notis = {
            left: root.querySelector('[data-noti="left"]'),
            right: root.querySelector('[data-noti="right"]'),
        };

        let vw = 0;
        let motoW = 0;
        let houseW = 0;
        let timeline = null;
        let t = 0;
        let dir = 1;
        let prevS = 0;
        let prevU = 0;
        let wheelDeg = 0;
        let cloudDrift = 0;
        let last = null;
        let raf = 0;
        let resizeRaf = 0;
        const cache = {};
        let wheelShown = NaN;
        let lastNoti = "";

        function measure() {
            vw = root.clientWidth;
            motoW = moto.offsetWidth;
            houseW = houseLeft.offsetWidth;
            layers.forEach((layer) => {
                const h = layer.el.offsetHeight;
                layer.tw = Math.max(1, Math.round(h * layer.ratio));
                layer.el.style.width = `${vw + layer.tw}px`;
                layer.el.style.backgroundSize = `${layer.tw}px 100%`;
            });
            timeline = buildTimeline({ vw, motoW });
            t = Math.min(t, timeline.length - 0.001);
        }

        function render(state, now, groundSpeed) {
            // cuando llega al final
            const shown = dir === 1 ? state.s : timeline.L - state.s;

            layers.forEach((layer) => {
                const pos = shown * layer.factor - (layer.drift ? cloudDrift : 0);
                const x = ((pos % layer.tw) + layer.tw) % layer.tw;
                writeTransform(layer.el, cache, layer.key, `translate3d(${-x.toFixed(2)}px,0,0)`);
            });

            //casas
            const margin = vw * 0.03;
            const lx = margin - shown;
            const rx = timeline.L + vw - margin - houseW - shown;
            if (cache.hl === undefined || (lx > -houseW - 40 && lx < vw + 40)) writeTransform(houseLeft, cache, "hl", `translate3d(${lx.toFixed(2)}px,0,0)`);
            if (cache.hr === undefined || (rx > -houseW - 40 && rx < vw + 40)) writeTransform(houseRight, cache, "hr", `translate3d(${rx.toFixed(2)}px,0,0)`);

            const x = dir === 1 ? state.u : vw - state.u;
            const visible = x > -motoW && x < vw + motoW;
            if (visible || cache.moto === undefined) {
                const moving = Math.min(1, Math.abs(groundSpeed) / timeline.V);
                const wobble = Math.sin((now / 1000) * Math.PI * 11) * (0.5 + 2.2 * moving);
                writeTransform(moto, cache, "moto", `translate3d(${(x - motoW / 2).toFixed(2)}px,0,0)`);
                writeTransform(bike, cache, "bike", `translate3d(0,${wobble.toFixed(2)}px,0)`);
                writeTransform(shadow, cache, "shadow", `translate3d(${wobble.toFixed(2)}px,0,0)`);

                //ruedas
                const deg = Math.round(wheelDeg * 10) / 10;
                if (deg !== wheelShown) {
                    wheelShown = deg;
                }
            }

            const notiNow = state.noti ? (dir === -1 ? "left" : "right") : "";
            if (notiNow !== lastNoti) {
                lastNoti = notiNow;
                notis.left.classList.toggle("is-visible", notiNow === "left");
                notis.right.classList.toggle("is-visible", notiNow === "right");
            }
        }

        function frame(now) {
            raf = requestAnimationFrame(frame);
            if (last === null) last = now;
            const dt = Math.min((now - last) / 1000, 0.05);
            last = now;

            t += dt;
            cloudDrift += dt * CLOUD_SPEED;
            let wrapped = false;
            if (t >= timeline.length) {
                t -= timeline.length;
                dir = -dir;
                root.dataset.dir = dir === 1 ? "right" : "left";
                wrapped = true;
            }

            const state = timeline.at(t);
            if (wrapped) {
                prevS = state.s;
                prevU = state.u;
            }
            const groundSpeed = dt > 0 ? (state.s - prevS + (state.u - prevU)) / dt : 0;
            prevS = state.s;
            prevU = state.u;

            const wheelR = motoW * WHEEL_RADIUS_RATIO;
            wheelDeg += ((groundSpeed * dt) / wheelR) * (180 / Math.PI);

            render(state, now, groundSpeed);
        }

        measure();
        root.dataset.dir = "right";

        const reduceMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
        if (reduceMotion) {
            t = timeline.marks.tCenter + 0.2;
            const s = timeline.at(t);
            prevS = s.s;
            prevU = s.u;
            render(s, 0, 0);
        } else {
            raf = requestAnimationFrame(frame);
        }

        function onResize() {
            cancelAnimationFrame(resizeRaf);
            resizeRaf = requestAnimationFrame(() => {
                measure();
                Object.keys(cache).forEach((k) => delete cache[k]);
                wheelShown = NaN;
                if (reduceMotion) {
                    t = timeline.marks.tCenter + 0.2;
                    render(timeline.at(t), 0, 0);
                }
            });
        }
        window.addEventListener("resize", onResize);

        return () => {
            cancelAnimationFrame(raf);
            cancelAnimationFrame(resizeRaf);
            window.removeEventListener("resize", onResize);
        };
    }, []);

    return (
        <div className="rex-scene" ref={rootRef} aria-hidden="true">
            <div className="rex-scene__sky" />
                <div className="rex-scene__layer rex-scene__layer--clouds" data-layer="clouds" style={{ backgroundImage: `url("${cloudsImg}")` }} />
            <div className="rex-scene__layer rex-scene__layer--far" data-layer="far" style={{ backgroundImage: `url("${farImg}")` }} />
                <div className="rex-scene__layer rex-scene__layer--mid" data-layer="mid" style={{ backgroundImage: `url("${midImg}")` }} />
            <div className="rex-scene__layer rex-scene__layer--bushes" data-layer="bushes" style={{ backgroundImage: `url("${bushesImg}")` }} />
                <img className="rex-scene__house" src={houseA} alt="" data-house="left" decoding="async" />
            <img className="rex-scene__house" src={houseB} alt="" data-house="right" decoding="async" />
                <div className="rex-scene__layer rex-scene__layer--ground" data-layer="ground" style={{ backgroundImage: `url("${groundImg}")` }} />
            <div className="rex-scene__night" />

            <div className="rex-scene__moto" data-moto>
                <div className="rex-scene__moto-flip">
                    <img className="rex-scene__moto-part" src={motoShadow} alt="" data-shadow decoding="async" />
                    <div className="rex-scene__moto-part" data-bike>
                        <div className="rex-scene__moto-part" data-wheels dangerouslySetInnerHTML={{ __html: motoWheels }} />
                        <img className="rex-scene__moto-part" src={motoBody} alt="" data-body decoding="async" />
                    </div>
                </div>
            </div>

            <Notification side="left" />
            <Notification side="right" />
        </div>
    );
}

export const LoginBackground = memo(LoginBackgroundBase);

function Notification({ side }) {
    return (
        <div className={`rex-scene__noti rex-scene__noti--${side}`} data-noti={side}>
            <img src={noti} alt="" />
        </div>
    );
}
