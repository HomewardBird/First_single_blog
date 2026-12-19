"use strict";
(() => {
  // node_modules/motion-dom/dist/es/animation/GroupAnimation.mjs
  var GroupAnimation = class {
    constructor(animations) {
      this.stop = () => {
        for (const animation of this.animations)
          animation.stop();
      };
      const grouped = /* @__PURE__ */ new Set();
      for (const animation of animations) {
        animation && grouped.add(animation.grouped || animation);
      }
      this.animations = [...grouped];
    }
    get finished() {
      return Promise.all(this.animations.map((animation) => animation.finished));
    }
    /**
     * TODO: Filter out cancelled or stopped animations before returning
     */
    getAll(propName) {
      return this.animations[0][propName];
    }
    attachTimeline(timeline) {
      const subscriptions = this.animations.map((animation) => animation.attachTimeline(timeline));
      return () => {
        subscriptions.forEach((cancel, i) => {
          cancel && cancel();
          this.animations[i].stop();
        });
      };
    }
    get time() {
      return this.getAll("time");
    }
    /**
     * Setters and methods name the property directly, rather than through
     * a shared helper, so each call site stays monomorphic. Sequences
     * call these on every animation, many times a second.
     */
    set time(time2) {
      for (const animation of this.animations)
        animation.time = time2;
    }
    get speed() {
      return this.getAll("speed");
    }
    set speed(speed) {
      for (const animation of this.animations)
        animation.speed = speed;
    }
    get state() {
      return this.getAll("state");
    }
    get startTime() {
      return this.getAll("startTime");
    }
    get duration() {
      return getMax(this.animations, "duration");
    }
    get iterationDuration() {
      return getMax(this.animations, "iterationDuration");
    }
    play() {
      for (const animation of this.animations)
        animation.play();
    }
    pause() {
      for (const animation of this.animations)
        animation.pause();
    }
    cancel() {
      for (const animation of this.animations)
        animation.cancel();
    }
    complete() {
      for (const animation of this.animations)
        animation.complete();
    }
  };
  function getMax(animations, propName) {
    let max = 0;
    for (let i = 0; i < animations.length; i++) {
      const value = animations[i][propName];
      if (value !== null && value > max) {
        max = value;
      }
    }
    return max;
  }

  // node_modules/motion-dom/dist/es/animation/GroupAnimationWithThen.mjs
  var GroupAnimationWithThen = class extends GroupAnimation {
    then(onResolve, _onReject) {
      return this.finished.finally(onResolve).then(() => {
      });
    }
  };

  // node_modules/motion-utils/dist/es/array.mjs
  function addUniqueItem(arr, item) {
    if (arr.indexOf(item) === -1)
      arr.push(item);
  }
  function removeItem(arr, item) {
    const index = arr.indexOf(item);
    if (index > -1)
      arr.splice(index, 1);
  }

  // node_modules/motion-utils/dist/es/clamp.mjs
  var clamp = (min, max, v) => {
    if (v > max)
      return max;
    if (v < min)
      return min;
    return v;
  };

  // node_modules/motion-utils/dist/es/format-error-message.mjs
  function formatErrorMessage(message, errorCode) {
    return errorCode ? `${message}. For more information and steps for solving, visit https://motion.dev/troubleshooting/${errorCode}` : message;
  }

  // node_modules/motion-utils/dist/es/errors.mjs
  var warning = () => {
  };
  var invariant = () => {
  };
  if (typeof process !== "undefined" && true) {
    warning = (check2, message, errorCode) => {
      if (!check2 && typeof console !== "undefined") {
        console.warn(formatErrorMessage(message, errorCode));
      }
    };
    invariant = (check2, message, errorCode) => {
      if (!check2) {
        throw new Error(formatErrorMessage(message, errorCode));
      }
    };
  }

  // node_modules/motion-utils/dist/es/global-config.mjs
  var MotionGlobalConfig = {};

  // node_modules/motion-utils/dist/es/is-numerical-string.mjs
  var isNumericalString = (v) => /^-?(?:\d+(?:\.\d+)?|\.\d+)(?:e[-+]?\d+)?$/iu.test(v);

  // node_modules/motion-utils/dist/es/is-object.mjs
  var isObject = (value) => typeof value === "object" && value !== null;

  // node_modules/motion-utils/dist/es/is-zero-value-string.mjs
  var isZeroValueString = (v) => /^0[^.\s]+$/u.test(v);

  // node_modules/motion-utils/dist/es/memo.mjs
  // @__NO_SIDE_EFFECTS__
  function memo(callback) {
    let result;
    return () => {
      if (result === void 0)
        result = callback();
      return result;
    };
  }

  // node_modules/motion-utils/dist/es/noop.mjs
  var noop = /* @__NO_SIDE_EFFECTS__ */ (any) => any;

  // node_modules/motion-utils/dist/es/pipe.mjs
  var pipe = (...transformers) => transformers.reduce((a, b) => (v) => b(a(v)));

  // node_modules/motion-utils/dist/es/progress.mjs
  var progress = /* @__NO_SIDE_EFFECTS__ */ (from, to, value) => {
    const range = to - from;
    return range ? (value - from) / range : 1;
  };

  // node_modules/motion-utils/dist/es/subscription-manager.mjs
  var SubscriptionManager = class {
    constructor() {
      this.subscriptions = [];
    }
    add(handler) {
      addUniqueItem(this.subscriptions, handler);
      return () => this.remove(handler);
    }
    remove(handler) {
      removeItem(this.subscriptions, handler);
    }
    notify(a, b, c) {
      const numSubscriptions = this.subscriptions.length;
      if (!numSubscriptions)
        return;
      if (numSubscriptions === 1) {
        this.subscriptions[0](a, b, c);
      } else {
        for (let i = 0; i < numSubscriptions; i++) {
          const handler = this.subscriptions[i];
          handler && handler(a, b, c);
        }
      }
    }
    getSize() {
      return this.subscriptions.length;
    }
    clear() {
      this.subscriptions.length = 0;
    }
  };

  // node_modules/motion-utils/dist/es/time-conversion.mjs
  var secondsToMilliseconds = /* @__NO_SIDE_EFFECTS__ */ (seconds) => seconds * 1e3;
  var millisecondsToSeconds = /* @__NO_SIDE_EFFECTS__ */ (milliseconds) => milliseconds / 1e3;

  // node_modules/motion-utils/dist/es/velocity-per-second.mjs
  var velocityPerSecond = /* @__NO_SIDE_EFFECTS__ */ (velocity, frameDuration) => frameDuration ? velocity * (1e3 / frameDuration) : 0;

  // node_modules/motion-utils/dist/es/warn-once.mjs
  var warned = /* @__PURE__ */ new Set();
  function warnOnce(condition, message, errorCode) {
    if (condition || warned.has(message))
      return;
    console.warn(formatErrorMessage(message, errorCode));
    warned.add(message);
  }

  // node_modules/motion-utils/dist/es/wrap.mjs
  var wrap = (min, max, v) => {
    const rangeSize = max - min;
    return ((v - min) % rangeSize + rangeSize) % rangeSize + min;
  };

  // node_modules/motion-utils/dist/es/easing/cubic-bezier.mjs
  var calcBezier = (t, a1, a2) => t * (3 * (1 - t) * ((1 - t) * a1 + t * a2) + t * t);
  // @__NO_SIDE_EFFECTS__
  function cubicBezier(mX1, mY1, mX2, mY2) {
    if (mX1 === mY1 && mX2 === mY2)
      return noop;
    return (x) => {
      let lowerBound = 0;
      let upperBound = 1;
      let t = x;
      for (let i = 0; ; i++) {
        if (!(t >= lowerBound && t <= upperBound)) {
          t = (lowerBound + upperBound) / 2;
        }
        const currentX = calcBezier(t, mX1, mX2) - x;
        if (currentX * currentX < 1e-28 || i === 40)
          break;
        currentX > 0 ? upperBound = t : lowerBound = t;
        t -= currentX * 1e-7 / (calcBezier(t + 1e-7, mX1, mX2) - x - currentX);
      }
      return calcBezier(t, mY1, mY2);
    };
  }

  // node_modules/motion-utils/dist/es/easing/modifiers/mirror.mjs
  var mirrorEasing = /* @__NO_SIDE_EFFECTS__ */ (easing) => (p) => p <= 0.5 ? easing(2 * p) / 2 : (2 - easing(2 * (1 - p))) / 2;

  // node_modules/motion-utils/dist/es/easing/modifiers/reverse.mjs
  var reverseEasing = /* @__NO_SIDE_EFFECTS__ */ (easing) => (p) => 1 - easing(1 - p);

  // node_modules/motion-utils/dist/es/easing/back.mjs
  var backOut = /* @__PURE__ */ cubicBezier(0.33, 1.53, 0.69, 0.99);
  var backIn = /* @__PURE__ */ reverseEasing(backOut);
  var backInOut = /* @__PURE__ */ mirrorEasing(backIn);

  // node_modules/motion-utils/dist/es/easing/anticipate.mjs
  var anticipate = (p) => p >= 1 ? 1 : (p *= 2) < 1 ? 0.5 * backIn(p) : 0.5 * (2 - Math.pow(2, -10 * (p - 1)));

  // node_modules/motion-utils/dist/es/easing/circ.mjs
  var circIn = (p) => 1 - Math.sin(Math.acos(p));
  var circOut = /* @__PURE__ */ reverseEasing(circIn);
  var circInOut = /* @__PURE__ */ mirrorEasing(circIn);

  // node_modules/motion-utils/dist/es/easing/ease.mjs
  var easeIn = /* @__PURE__ */ cubicBezier(0.42, 0, 1, 1);
  var easeOut = /* @__PURE__ */ cubicBezier(0, 0, 0.58, 1);
  var easeInOut = /* @__PURE__ */ cubicBezier(0.42, 0, 0.58, 1);

  // node_modules/motion-utils/dist/es/easing/utils/is-easing-array.mjs
  var isEasingArray = /* @__NO_SIDE_EFFECTS__ */ (ease2) => {
    return Array.isArray(ease2) && typeof ease2[0] !== "number";
  };

  // node_modules/motion-utils/dist/es/easing/utils/get-easing-for-segment.mjs
  // @__NO_SIDE_EFFECTS__
  function getEasingForSegment(easing, i) {
    return isEasingArray(easing) ? easing[wrap(0, easing.length, i)] : easing;
  }

  // node_modules/motion-utils/dist/es/easing/utils/is-bezier-definition.mjs
  var isBezierDefinition = /* @__NO_SIDE_EFFECTS__ */ (easing) => Array.isArray(easing) && typeof easing[0] === "number";

  // node_modules/motion-utils/dist/es/easing/utils/map.mjs
  var easingLookup = {
    linear: noop,
    easeIn,
    easeInOut,
    easeOut,
    circIn,
    circInOut,
    circOut,
    backIn,
    backInOut,
    backOut,
    anticipate
  };
  var isValidEasing = (easing) => {
    return typeof easing === "string";
  };
  var easingDefinitionToFunction = (definition) => {
    if (isBezierDefinition(definition)) {
      typeof process !== "undefined" && true && invariant(definition.length === 4, `Cubic bezier arrays must contain four numerical values.`, "cubic-bezier-length");
      const [x1, y1, x2, y2] = definition;
      return cubicBezier(x1, y1, x2, y2);
    } else if (isValidEasing(definition)) {
      typeof process !== "undefined" && true && invariant(easingLookup[definition] !== void 0, `Invalid easing type '${definition}'`, "invalid-easing-type");
      return easingLookup[definition];
    }
    return definition;
  };

  // node_modules/motion-dom/dist/es/frameloop/frame-data.mjs
  var frameData = {
    delta: 0,
    timestamp: 0,
    isProcessing: false
  };

  // node_modules/motion-dom/dist/es/frameloop/sync-time.mjs
  var now;
  function clearTime() {
    now = void 0;
  }
  var time = {
    now: () => {
      if (now === void 0) {
        time.set(frameData.isProcessing || MotionGlobalConfig.useManualTiming ? frameData.timestamp : performance.now());
      }
      return now;
    },
    set: (newTime) => {
      now = newTime;
      queueMicrotask(clearTime);
    }
  };

  // node_modules/motion-dom/dist/es/render/dom/is-css-var.mjs
  var isCSSVar = (name) => name.startsWith("--");

  // node_modules/motion-dom/dist/es/effects/style/output.mjs
  function setStyle(element, name, value) {
    isCSSVar(name) ? element.style.setProperty(name, value) : element.style[name] = value;
  }
  var animateStyle = (element, keyframes2, options) => element.animate(keyframes2, options);
  var createStyleAnimation = (element, keyframes2, options) => new Animation(new KeyframeEffect(element, keyframes2, options));

  // node_modules/motion-dom/dist/es/animation/utils/sample-delta.mjs
  var sampleDelta = 10;

  // node_modules/motion-dom/dist/es/animation/keyframes/get-final.mjs
  function getFinalKeyframe(keyframes2, { repeat, repeatType = "loop" }, finalKeyframe, speed = 1) {
    let first;
    let last2;
    let numResolved = 0;
    for (let i = 0; i < keyframes2.length; i++) {
      const keyframe = keyframes2[i];
      if (keyframe !== null) {
        if (!numResolved++)
          first = keyframe;
        last2 = keyframe;
      }
    }
    const useFirstKeyframe = speed < 0 || repeat && repeatType !== "loop" && repeat % 2 === 1;
    const index = useFirstKeyframe ? 0 : numResolved - 1;
    return !index || finalKeyframe === void 0 ? index ? last2 : first : finalKeyframe;
  }

  // node_modules/motion-dom/dist/es/animation/waapi/utils/linear.mjs
  var generateLinearEasing = (easing, duration, resolution = 10) => {
    let points = "";
    const numPoints = Math.max(Math.round(duration / resolution), 2);
    for (let i = 0; i < numPoints; i++) {
      points += Math.round(easing(i / (numPoints - 1)) * 1e4) / 1e4 + ", ";
    }
    return `linear(${points.substring(0, points.length - 2)})`;
  };

  // node_modules/motion-dom/dist/es/animation/generators/utils/calc-duration.mjs
  var maxGeneratorDuration = 2e4;
  function calcGeneratorDuration(generator, timeStep = 50, maxDuration2 = maxGeneratorDuration, keyframes2) {
    let duration = 0;
    let state = generator.next(duration);
    keyframes2?.push(state.value);
    while (!state.done && duration < maxDuration2) {
      duration += timeStep;
      state = generator.next(duration);
      keyframes2?.push(state.value);
    }
    return duration >= maxDuration2 ? Infinity : duration;
  }

  // node_modules/motion-dom/dist/es/animation/generators/utils/create-generator-easing.mjs
  function createGeneratorEasing(options, scale2 = 100, createGenerator) {
    const { keyframes: k, velocity: v } = options;
    const delta = k && k[k.length - 1] - k[0];
    const generator = createGenerator({
      ...options,
      velocity: v && delta ? v * scale2 / delta : v,
      keyframes: [0, scale2]
    });
    const duration = Math.min(calcGeneratorDuration(generator), maxGeneratorDuration);
    return {
      type: "keyframes",
      ease: (progress2) => {
        return generator.next(duration * progress2).value / scale2;
      },
      duration: millisecondsToSeconds(duration)
    };
  }

  // node_modules/motion-dom/dist/es/animation/generators/spring.mjs
  var defaultStiffness = 100;
  var defaultDamping = 10;
  var defaultMass = 1;
  var defaultDuration = 800;
  var defaultBounce = 0.3;
  var defaultVisualDuration = 0.3;
  var restSpeedGranular = 0.01;
  var restSpeedDefault = 2;
  var restDeltaGranular = 5e-3;
  var restDeltaDefault = 0.5;
  var minDuration = 0.01;
  var maxDuration = 10;
  var minDamping = 0.05;
  var bounceToDampingRatio = (bounce) => bounce < 0 ? 1 / Math.max(1 + bounce, minDamping) : Math.max(1 - bounce, minDamping);
  function overdampedFreqScale(dampingRatio, criticalFreqTime) {
    if (!(dampingRatio > 1))
      return 1;
    const root = Math.sqrt(dampingRatio * dampingRatio - 1);
    const slow = dampingRatio - root;
    const fast = dampingRatio + root;
    const target = 2 * root * Math.exp(-criticalFreqTime) * (1 + criticalFreqTime);
    return approximateRoot((freqTime) => fast * Math.exp(-slow * freqTime) - slow * Math.exp(-fast * freqTime) - target, (freqTime) => Math.exp(-fast * freqTime) - Math.exp(-slow * freqTime), criticalFreqTime) / criticalFreqTime;
  }
  function calcAngularFreq(undampedFreq, dampingRatio) {
    return undampedFreq * Math.sqrt(1 - dampingRatio * dampingRatio);
  }
  var rootIterations = 12;
  function approximateRoot(envelope, derivative, initialGuess) {
    let result = initialGuess;
    for (let i = 1; i < rootIterations; i++) {
      result = result - envelope(result) / derivative(result);
    }
    return result;
  }
  var safeMin = 1e-3;
  function findSpring({ duration = defaultDuration, bounce = defaultBounce }) {
    let envelope;
    let derivative;
    warning(duration <= secondsToMilliseconds(maxDuration), "Spring duration must be 10 seconds or less", "spring-duration-limit");
    const dampingRatio = bounceToDampingRatio(bounce);
    duration = clamp(minDuration, maxDuration, millisecondsToSeconds(duration));
    if (dampingRatio < 1) {
      envelope = (undampedFreq2) => {
        const exponentialDecay = undampedFreq2 * dampingRatio;
        const delta = exponentialDecay * duration;
        const b = calcAngularFreq(undampedFreq2, dampingRatio);
        const c = Math.exp(-delta);
        return safeMin - exponentialDecay / b * c;
      };
      derivative = (undampedFreq2) => {
        const exponentialDecay = undampedFreq2 * dampingRatio;
        const delta = exponentialDecay * duration;
        const e = dampingRatio * dampingRatio * undampedFreq2 * undampedFreq2 * duration;
        const f = Math.exp(-delta);
        const g = calcAngularFreq(undampedFreq2 * undampedFreq2, dampingRatio);
        const factor = -envelope(undampedFreq2) + safeMin > 0 ? -1 : 1;
        return factor * -e * f / g;
      };
    } else {
      envelope = (undampedFreq2) => {
        const a = Math.exp(-undampedFreq2 * duration);
        const b = undampedFreq2 * duration + 1;
        return -safeMin + a * b;
      };
      derivative = (undampedFreq2) => {
        const a = Math.exp(-undampedFreq2 * duration);
        const b = -undampedFreq2 * (duration * duration);
        return a * b;
      };
    }
    const initialGuess = 5 / duration;
    const criticalFreq = approximateRoot(envelope, derivative, initialGuess);
    const undampedFreq = criticalFreq * overdampedFreqScale(dampingRatio, criticalFreq * duration);
    const stiffness = undampedFreq * undampedFreq;
    return {
      stiffness,
      damping: dampingRatio * 2 * Math.sqrt(stiffness),
      duration: secondsToMilliseconds(duration)
    };
  }
  var isValidPhysics = (value, canBeZero) => (canBeZero ? value >= 0 : value > 0) && value < Infinity;
  function resolvePhysics(value, canBeZero) {
    if (isValidPhysics(value, canBeZero))
      return value;
    if (true) {
      warning(value === void 0 || value === "auto", "Spring stiffness and mass must be positive, damping 0 or greater", "spring-invalid-physics");
    }
    return void 0;
  }
  function getSpringOptions(options) {
    const validStiffness = resolvePhysics(options.stiffness);
    const validDamping = resolvePhysics(options.damping, true);
    const validMass = resolvePhysics(options.mass);
    const springOptions = {
      ...options,
      stiffness: validStiffness ?? defaultStiffness,
      damping: validDamping ?? defaultDamping,
      mass: validMass ?? defaultMass,
      isResolvedFromDuration: false,
      // stiffness/damping/mass overrides duration/bounce
      isTimeDefined: (validStiffness ?? validDamping ?? validMass) === void 0 && (options.duration !== void 0 || options.bounce !== void 0)
    };
    if (springOptions.isTimeDefined) {
      if (options.visualDuration) {
        const dampingRatio = bounceToDampingRatio(options.bounce || 0);
        const root = 2 * Math.PI / (options.visualDuration * 1.2) * overdampedFreqScale(dampingRatio, 2 * Math.PI / 1.2);
        springOptions.stiffness = root * root;
        springOptions.damping = 2 * dampingRatio * Math.sqrt(springOptions.stiffness);
      } else {
        Object.assign(springOptions, findSpring(springOptions));
        springOptions.isResolvedFromDuration = true;
      }
      if (!isValidPhysics(springOptions.stiffness) || !isValidPhysics(springOptions.damping, true)) {
        springOptions.stiffness = defaultStiffness;
        springOptions.damping = defaultDamping;
      }
    }
    return springOptions;
  }
  function springGenerator(optionsOrVisualDuration = defaultVisualDuration, bounce = defaultBounce) {
    const options = typeof optionsOrVisualDuration !== "object" ? {
      visualDuration: optionsOrVisualDuration,
      keyframes: [0, 1],
      bounce
    } : optionsOrVisualDuration;
    const origin = options.keyframes[0];
    const target = options.keyframes[options.keyframes.length - 1];
    const state = { done: false, value: origin };
    const { stiffness, damping, mass, duration, isResolvedFromDuration, isTimeDefined } = getSpringOptions(options);
    const inheritVelocity = (velocity) => isResolvedFromDuration ? 0 : -millisecondsToSeconds(velocity);
    const dampingRatio = damping / (2 * Math.sqrt(stiffness * mass));
    const undampedAngularFreq = millisecondsToSeconds(Math.sqrt(stiffness / mass));
    const decay = dampingRatio * undampedAngularFreq;
    const s = {
      target,
      delta: target - origin,
      velocity: inheritVelocity(options.velocity) || 0,
      restSpeed: 0,
      restDelta: 0
    };
    const setRestThresholds = () => {
      const isGranularScale = Math.abs(s.delta) < 5;
      s.restSpeed = options.restSpeed || (isGranularScale ? restSpeedGranular : restSpeedDefault);
      s.restDelta = options.restDelta || (isGranularScale ? restDeltaGranular : restDeltaDefault);
    };
    setRestThresholds();
    let resolveSpring;
    let resolveVelocity;
    let update;
    if (dampingRatio < 1) {
      const angularFreq = calcAngularFreq(undampedAngularFreq, dampingRatio);
      const c = { A: 0, sinC: 0, cosC: 0, t: -1, env: 0, sin: 0, cos: 0 };
      update = () => {
        c.A = (s.velocity + decay * s.delta) / angularFreq;
        c.sinC = decay * c.A + s.delta * angularFreq;
        c.cosC = decay * s.delta - c.A * angularFreq;
      };
      const sample = (t) => {
        if (t !== c.t) {
          c.t = t;
          c.env = Math.exp(-decay * t);
          c.sin = Math.sin(angularFreq * t);
          c.cos = Math.cos(angularFreq * t);
        }
      };
      resolveSpring = (t) => {
        sample(t);
        return s.target - c.env * (c.A * c.sin + s.delta * c.cos);
      };
      resolveVelocity = (t) => {
        sample(t);
        return c.env * (c.sinC * c.sin + c.cosC * c.cos);
      };
    } else if (dampingRatio === 1) {
      const c = { C: 0 };
      update = () => {
        c.C = s.velocity + undampedAngularFreq * s.delta;
      };
      resolveSpring = (t) => s.target - Math.exp(-undampedAngularFreq * t) * (s.delta + c.C * t);
      resolveVelocity = (t) => Math.exp(-undampedAngularFreq * t) * (undampedAngularFreq * c.C * t - s.velocity);
    } else {
      const dampedAngularFreq = undampedAngularFreq * Math.sqrt(dampingRatio * dampingRatio - 1);
      const slow = decay - dampedAngularFreq;
      const fast = decay + dampedAngularFreq;
      const limit = dampedAngularFreq < 1 || isTimeDefined ? Infinity : 300 / dampedAngularFreq;
      const decayAt = (rate, t) => Math.exp(t > limit ? (decay - rate) * limit - decay * t : -rate * t);
      const c = { S: 0, F: 0 };
      update = () => {
        const P = (s.velocity + decay * s.delta) / dampedAngularFreq;
        c.S = (s.delta + P) / 2;
        c.F = (s.delta - P) / 2;
      };
      resolveSpring = (t) => s.target - c.S * decayAt(slow, t) - c.F * decayAt(fast, t);
      resolveVelocity = (t) => slow * c.S * decayAt(slow, t) + fast * c.F * decayAt(fast, t);
    }
    update();
    const calculatedDuration = isResolvedFromDuration ? duration || null : null;
    const generator = {
      calculatedDuration,
      /**
       * Aim the spring at a new target from its current position and
       * velocity, reusing the resolved physics and closures.
       */
      retarget: (keyframes2, newVelocity) => {
        s.target = keyframes2[keyframes2.length - 1];
        s.delta = s.target - keyframes2[0];
        s.velocity = inheritVelocity(newVelocity);
        if (!(options.restSpeed && options.restDelta))
          setRestThresholds();
        generator.calculatedDuration = calculatedDuration;
        state.done = false;
        update();
      },
      velocity: (t) => secondsToMilliseconds(resolveVelocity(t)),
      next: (t) => {
        const current = resolveSpring(t);
        if (!isResolvedFromDuration) {
          const currentVelocity = secondsToMilliseconds(resolveVelocity(t));
          state.done = Math.abs(currentVelocity) <= s.restSpeed && Math.abs(s.target - current) <= s.restDelta;
        } else {
          state.done = t >= duration;
        }
        state.value = state.done ? s.target : current;
        return state;
      },
      toString: () => {
        const easingDuration = Math.min(calcGeneratorDuration(generator), maxGeneratorDuration);
        const easing = generateLinearEasing((progress2) => generator.next(easingDuration * progress2).value, easingDuration, 30);
        return easingDuration + "ms " + easing;
      }
    };
    return generator;
  }
  var spring = /* @__PURE__ */ Object.assign(springGenerator, {
    applyToOptions: (options) => {
      const generatorOptions = createGeneratorEasing(options, 100, springGenerator);
      options.ease = generatorOptions.ease;
      options.duration = secondsToMilliseconds(generatorOptions.duration);
      options.type = "keyframes";
      return options;
    }
  });

  // node_modules/motion-dom/dist/es/animation/generators/inertia.mjs
  function inertia({ keyframes: keyframes2, velocity = 0, power = 0.8, timeConstant = 325, bounceDamping = 10, bounceStiffness = 500, modifyTarget, min, max, restDelta = 0.5, restSpeed }) {
    const origin = keyframes2[0];
    const state = {
      done: false,
      value: origin
    };
    const isOutOfBounds = (v) => v < min || v > max;
    const nearestBoundary = (v) => {
      if (min === void 0)
        return max;
      if (max === void 0)
        return min;
      return Math.abs(min - v) < Math.abs(max - v) ? min : max;
    };
    let amplitude = power * velocity;
    const ideal = origin + amplitude;
    const target = modifyTarget ? modifyTarget(ideal) : ideal;
    if (target !== ideal)
      amplitude = target - origin;
    const calcDelta = (t) => -amplitude * Math.exp(-t / timeConstant);
    const applyFriction = (t) => {
      const delta = calcDelta(t);
      state.done = Math.abs(delta) <= restDelta;
      state.value = state.done ? target : t ? target + delta : origin;
    };
    let timeReachedBoundary;
    let spring$1;
    const checkCatchBoundary = (t) => {
      if (!isOutOfBounds(state.value))
        return;
      timeReachedBoundary = t;
      spring$1 = spring({
        keyframes: [state.value, nearestBoundary(state.value)],
        /**
         * The friction curve is target + calcDelta(t), so its exact
         * derivative is -calcDelta(t) / timeConstant in units/ms,
         * converted here to the units/second expected by spring.
         */
        velocity: -calcDelta(t) / timeConstant * 1e3,
        damping: bounceDamping,
        stiffness: bounceStiffness,
        restDelta,
        restSpeed
      });
    };
    checkCatchBoundary(0);
    return {
      calculatedDuration: null,
      next: (t) => {
        let hasUpdatedFrame = false;
        if (!spring$1 && timeReachedBoundary === void 0) {
          hasUpdatedFrame = true;
          applyFriction(t);
          checkCatchBoundary(t);
        }
        if (timeReachedBoundary !== void 0 && t >= timeReachedBoundary) {
          return spring$1.next(t - timeReachedBoundary);
        } else {
          !hasUpdatedFrame && applyFriction(t);
          return state;
        }
      }
    };
  }

  // node_modules/motion-dom/dist/es/frameloop/order.mjs
  var stepsOrder = [
    "setup",
    // Compute
    "read",
    // Read
    "resolveKeyframes",
    // Write/Read/Write/Read
    "preUpdate",
    // Compute
    "update",
    // Compute
    "preRender",
    // Compute
    "render",
    // Write
    "postRender"
    // Compute
  ];

  // node_modules/motion-dom/dist/es/frameloop/render-step.mjs
  function createRenderStep(runNextFrame) {
    let thisFrame = /* @__PURE__ */ new Set();
    let nextFrame2 = /* @__PURE__ */ new Set();
    let isProcessing = false;
    let flushNextFrame = false;
    let running;
    const toKeepAlive = /* @__PURE__ */ new Set();
    let latestFrameData;
    function triggerCallback(callback) {
      if (toKeepAlive.has(callback)) {
        nextFrame2.add(callback);
        runNextFrame();
      }
      try {
        ;
        (running = callback)(latestFrameData);
      } catch (error) {
        queueMicrotask(() => {
          throw error;
        });
      }
    }
    const step = {
      /**
       * Schedule a process to run on the next frame.
       */
      schedule: (callback, keepAlive = false, immediate = false) => {
        const addToCurrentFrame = immediate && isProcessing;
        const queue = addToCurrentFrame ? thisFrame : nextFrame2;
        if (keepAlive)
          toKeepAlive.add(callback);
        addToCurrentFrame && callback !== running && queue.delete(callback);
        queue.add(callback);
        return callback;
      },
      /**
       * Cancel the provided callback from running on the next frame.
       */
      cancel: (callback) => {
        nextFrame2.delete(callback);
        toKeepAlive.delete(callback);
      },
      /**
       * Execute all schedule callbacks.
       */
      process: (frameData2) => {
        latestFrameData = frameData2;
        if (isProcessing) {
          flushNextFrame = true;
          return;
        }
        isProcessing = true;
        const prevFrame = thisFrame;
        thisFrame = nextFrame2;
        nextFrame2 = prevFrame;
        thisFrame.forEach(triggerCallback);
        thisFrame.clear();
        running = void 0;
        isProcessing = false;
        if (flushNextFrame) {
          flushNextFrame = false;
          step.process(frameData2);
        }
      }
    };
    return step;
  }

  // node_modules/motion-dom/dist/es/frameloop/batcher.mjs
  var maxElapsed = 40;
  function createRenderBatcher(scheduleNextBatch, allowKeepAlive, state = {
    delta: 0,
    timestamp: 0,
    isProcessing: false
  }) {
    let runNextFrame = false;
    let useDefaultElapsed = true;
    const flagRunNextFrame = () => runNextFrame = true;
    const steps = {};
    const schedule = {};
    for (const key of stepsOrder) {
      const step = steps[key] = createRenderStep(flagRunNextFrame);
      schedule[key] = (process2, keepAlive = false, immediate = false) => {
        if (!runNextFrame)
          wake();
        return step.schedule(process2, keepAlive, immediate);
      };
    }
    const { setup, read: read2, resolveKeyframes, preUpdate, update, preRender, render, postRender } = steps;
    const processBatch = () => {
      const useManualTiming = MotionGlobalConfig.useManualTiming;
      const timestamp = useManualTiming ? state.timestamp : performance.now();
      runNextFrame = false;
      if (!useManualTiming) {
        state.delta = useDefaultElapsed ? 1e3 / 60 : Math.max(Math.min(timestamp - state.timestamp, maxElapsed), 1);
      }
      state.timestamp = timestamp;
      state.isProcessing = true;
      setup.process(state);
      read2.process(state);
      resolveKeyframes.process(state);
      preUpdate.process(state);
      update.process(state);
      preRender.process(state);
      render.process(state);
      postRender.process(state);
      state.isProcessing = false;
      if (runNextFrame && allowKeepAlive) {
        useDefaultElapsed = false;
        scheduleNextBatch(processBatch);
      }
    };
    const wake = () => {
      runNextFrame = true;
      useDefaultElapsed = true;
      if (!state.isProcessing) {
        scheduleNextBatch(processBatch);
      }
    };
    const cancel = (process2) => {
      for (let i = 0; i < stepsOrder.length; i++) {
        steps[stepsOrder[i]].cancel(process2);
      }
    };
    return { schedule, cancel, state, steps };
  }

  // node_modules/motion-dom/dist/es/frameloop/frame.mjs
  var frameBatcher = /* @__PURE__ */ createRenderBatcher(typeof requestAnimationFrame !== "undefined" ? requestAnimationFrame : noop, true, frameData);
  var frame = /* @__PURE__ */ (() => frameBatcher.schedule)();
  var cancelFrame = /* @__PURE__ */ (() => frameBatcher.cancel)();

  // node_modules/motion-dom/dist/es/animation/drivers/frame.mjs
  var frameloopDriver = (update) => {
    const passTimestamp = ({ timestamp }) => update(timestamp);
    return {
      start: (keepAlive = true) => frame.update(passTimestamp, keepAlive),
      stop: () => cancelFrame(passTimestamp),
      /**
       * If we're processing this frame we can use the
       * framelocked timestamp to keep things in sync.
       */
      now: () => frameData.isProcessing ? frameData.timestamp : time.now()
    };
  };

  // node_modules/motion-dom/dist/es/value/types/utils/sanitize.mjs
  var sanitize = (v) => Math.round(v * 1e5) / 1e5;

  // node_modules/motion-dom/dist/es/animation/utils/is-css-variable.mjs
  var checkStringStartsWith = (token) => (key) => typeof key === "string" && key.startsWith(token);
  var startsAsVariableToken = /* @__PURE__ */ checkStringStartsWith("var(--");
  var isCSSVariableToken = (value) => {
    const startsWithToken = startsAsVariableToken(value);
    if (!startsWithToken)
      return false;
    return singleCssVariableRegex.test(value.split("/*")[0].trim());
  };
  var singleCssVariableRegex = /var\(--(?:[\w-]+\s*|[\w-]+\s*,(?:\s*[^)(\s]|\s*\((?:[^)(]|\([^)(]*\))*\))+\s*)\)$/iu;
  function containsCSSVariable(value) {
    if (typeof value !== "string")
      return false;
    return value.split("/*")[0].includes("var(--");
  }

  // node_modules/motion-dom/dist/es/value/types/numbers/index.mjs
  var test = (v) => typeof v === "number";
  var number = {
    test,
    parse: parseFloat,
    transform: (v) => v
  };
  var alpha = {
    test,
    parse: parseFloat,
    transform: (v) => clamp(0, 1, v)
  };
  var scale = {
    test,
    parse: parseFloat,
    transform: (v) => v,
    default: 1
  };

  // node_modules/motion-dom/dist/es/value/types/utils/float-regex.mjs
  var floatRegex = /-?(?:\d+(?:\.\d+)?|\.\d+)(?:e[-+]?\d+)?/giu;

  // node_modules/motion-dom/dist/es/value/types/utils/single-color-regex.mjs
  var singleColorRegex = /^(?:#[\da-f]{3,8}|(?:rgb|hsl)a?\((?:-?[\d.]+(?:e[-+]?\d+)?%?[,\s]+){2}-?[\d.]+(?:e[-+]?\d+)?%?\s*(?:[,/]\s*)?(?:(?:\b\d+(?:\.\d+)?|\.\d+)(?:e[-+]?\d+)?)?%?\))$/iu;

  // node_modules/motion-dom/dist/es/value/types/color/utils.mjs
  var isColorString = (type, testProp) => (v) => {
    return Boolean(typeof v === "string" && singleColorRegex.test(v) && v.startsWith(type) || testProp && v != null && Object.prototype.hasOwnProperty.call(v, testProp));
  };
  var splitColor = (aName, bName, cName) => (v) => {
    if (typeof v !== "string")
      return v;
    const [a, b, c, alpha2] = v.match(floatRegex);
    return {
      [aName]: parseFloat(a),
      [bName]: parseFloat(b),
      [cName]: parseFloat(c),
      alpha: alpha2 !== void 0 ? parseFloat(alpha2) : 1
    };
  };

  // node_modules/motion-dom/dist/es/value/types/color/rgba.mjs
  var rgbUnit = {
    test: (v) => typeof v === "number",
    parse: parseFloat,
    transform: (v) => Math.round(clamp(0, 255, v))
  };
  var rgbaTransform = ({ red, green, blue, alpha: alpha$1 = 1 }) => "rgba(" + rgbUnit.transform(red) + ", " + rgbUnit.transform(green) + ", " + rgbUnit.transform(blue) + ", " + sanitize(alpha.transform(alpha$1)) + ")";
  var rgba = {
    test: /* @__PURE__ */ isColorString("rgb", "red"),
    parse: /* @__PURE__ */ splitColor("red", "green", "blue"),
    transform: rgbaTransform
  };

  // node_modules/motion-dom/dist/es/value/types/color/hex.mjs
  var channel = (v, i, size) => {
    const c = v.substring(1 + i * size, 1 + (i + 1) * size);
    return size > 1 ? c : c + c;
  };
  function parseHex(v) {
    const size = v.length > 5 ? 2 : 1;
    const alpha2 = channel(v, 3, size);
    return {
      red: parseInt(channel(v, 0, size), 16),
      green: parseInt(channel(v, 1, size), 16),
      blue: parseInt(channel(v, 2, size), 16),
      alpha: alpha2 ? parseInt(alpha2, 16) / 255 : 1
    };
  }
  var hex = {
    test: /* @__PURE__ */ isColorString("#"),
    parse: parseHex,
    transform: rgbaTransform
  };

  // node_modules/motion-dom/dist/es/value/types/numbers/units.mjs
  var createUnitType = /* @__NO_SIDE_EFFECTS__ */ (unit) => ({
    test: (v) => typeof v === "string" && v.endsWith(unit) && v.split(" ").length === 1,
    parse: parseFloat,
    transform: (v) => `${v}${unit}`
  });
  var degrees = /* @__PURE__ */ createUnitType("deg");
  var percent = /* @__PURE__ */ createUnitType("%");
  var px = /* @__PURE__ */ createUnitType("px");
  var vh = /* @__PURE__ */ createUnitType("vh");
  var vw = /* @__PURE__ */ createUnitType("vw");
  var progressPercentage = /* @__PURE__ */ (() => ({
    ...percent,
    parse: (v) => percent.parse(v) / 100,
    transform: (v) => percent.transform(v * 100)
  }))();

  // node_modules/motion-dom/dist/es/value/types/color/hsla.mjs
  var hsla = {
    test: /* @__PURE__ */ isColorString("hsl", "hue"),
    parse: /* @__PURE__ */ splitColor("hue", "saturation", "lightness"),
    transform: ({ hue, saturation, lightness, alpha: alpha$1 = 1 }) => {
      return "hsla(" + Math.round(hue) + ", " + percent.transform(sanitize(saturation)) + ", " + percent.transform(sanitize(lightness)) + ", " + sanitize(alpha.transform(alpha$1)) + ")";
    }
  };

  // node_modules/motion-dom/dist/es/value/types/color/index.mjs
  var color = {
    test: (v) => rgba.test(v) || hex.test(v) || hsla.test(v),
    parse: (v) => {
      if (rgba.test(v)) {
        return rgba.parse(v);
      } else if (hsla.test(v)) {
        return hsla.parse(v);
      } else {
        return hex.parse(v);
      }
    },
    transform: (v) => {
      return typeof v === "string" ? v : v.hasOwnProperty("red") ? rgba.transform(v) : hsla.transform(v);
    },
    getAnimatableNone: (v) => {
      const parsed = color.parse(v);
      parsed.alpha = 0;
      return color.transform(parsed);
    }
  };

  // node_modules/motion-dom/dist/es/value/types/complex/index.mjs
  var hasFloat = /-?(?:\d+(?:\.\d+)?|\.\d+)(?:e[-+]?\d+)?/;
  var hasColor = /(?:#[\da-f]{3,8}|(?:rgb|hsl)a?\((?:-?[\d.]+(?:e[-+]?\d+)?%?[,\s]+){2}-?[\d.]+(?:e[-+]?\d+)?%?\s*(?:[,/]\s*)?(?:(?:\b\d+(?:\.\d+)?|\.\d+)(?:e[-+]?\d+)?)?%?\))/i;
  function test2(v) {
    return isNaN(v) && typeof v === "string" && hasComplexValues(v);
  }
  var NUMBER_TOKEN = "number";
  var COLOR_TOKEN = "color";
  var VAR_TOKEN = "var";
  var VAR_FUNCTION_TOKEN = "var(";
  var SPLIT_TOKEN = "${}";
  var complexRegex = /var\s*\(\s*--(?:[\w-]+\s*|[\w-]+\s*,(?:\s*[^)(\s]|\s*\((?:[^)(]|\([^)(]*\))*\))+\s*)\)|#[\da-f]{3,8}|(?:rgb|hsl)a?\((?:-?[\d.]+(?:e[-+]?\d+)?%?[,\s]+){2}-?[\d.]+(?:e[-+]?\d+)?%?\s*(?:[,/]\s*)?(?:(?:\b\d+(?:\.\d+)?|\.\d+)(?:e[-+]?\d+)?)?%?\)|-?(?:\d+(?:\.\d+)?|\.\d+)(?:e[-+]?\d+)?(?![a-z]*\()/giu;
  function hasComplexValues(value) {
    const asString = value.toString();
    return hasFloat.test(asString) || hasColor.test(asString);
  }
  function analyseComplexValue(value) {
    const originalValue = value.toString();
    const values = [];
    const indexes = {
      color: [],
      number: [],
      var: []
    };
    const types = [];
    let i = 0;
    const tokenised = originalValue.replace(complexRegex, (parsedValue) => {
      if (color.test(parsedValue)) {
        indexes.color.push(i);
        types.push(COLOR_TOKEN);
        values.push(color.parse(parsedValue));
      } else if (parsedValue.startsWith(VAR_FUNCTION_TOKEN)) {
        indexes.var.push(i);
        types.push(VAR_TOKEN);
        values.push(parsedValue);
      } else {
        indexes.number.push(i);
        types.push(NUMBER_TOKEN);
        values.push(parseFloat(parsedValue));
      }
      ++i;
      return SPLIT_TOKEN;
    });
    const split = tokenised.split(SPLIT_TOKEN);
    return { values, split, indexes, types };
  }
  function parseComplexValue(v) {
    return analyseComplexValue(v).values;
  }
  function buildTransformer({ split, types }) {
    const numSections = split.length;
    return (v) => {
      let output = "";
      for (let i = 0; i < numSections; i++) {
        output += split[i];
        if (v[i] !== void 0) {
          const type = types[i];
          if (type === NUMBER_TOKEN) {
            output += sanitize(v[i]);
          } else if (type === COLOR_TOKEN) {
            output += color.transform(v[i]);
          } else {
            output += v[i];
          }
        }
      }
      return output;
    };
  }
  function createTransformer(source) {
    return buildTransformer(analyseComplexValue(source));
  }
  var convertToZero = (value, splitBefore) => {
    if (typeof value === "number") {
      return splitBefore?.trim().endsWith("/") ? value : 0;
    }
    return color.test(value) ? color.getAnimatableNone(value) : value;
  };
  function getAnimatableNone(v) {
    const info = analyseComplexValue(v);
    const transformer = buildTransformer(info);
    return transformer(info.values.map((value, i) => convertToZero(value, info.split[i])));
  }
  var complex = {
    test: test2,
    parse: parseComplexValue,
    createTransformer,
    getAnimatableNone
  };

  // node_modules/motion-dom/dist/es/value/types/color/hsla-to-rgba.mjs
  function hueToRgb(p, q, t) {
    if (t < 0)
      t += 1;
    if (t > 1)
      t -= 1;
    if (t < 1 / 6)
      return p + (q - p) * 6 * t;
    if (t < 1 / 2)
      return q;
    if (t < 2 / 3)
      return p + (q - p) * (2 / 3 - t) * 6;
    return p;
  }
  function hslaToRgba({ hue, saturation, lightness, alpha: alpha2 }) {
    hue /= 360;
    saturation /= 100;
    lightness /= 100;
    let red = 0;
    let green = 0;
    let blue = 0;
    if (!saturation) {
      red = green = blue = lightness;
    } else {
      const q = lightness < 0.5 ? lightness * (1 + saturation) : lightness + saturation - lightness * saturation;
      const p = 2 * lightness - q;
      red = hueToRgb(p, q, hue + 1 / 3);
      green = hueToRgb(p, q, hue);
      blue = hueToRgb(p, q, hue - 1 / 3);
    }
    return {
      red: Math.round(red * 255),
      green: Math.round(green * 255),
      blue: Math.round(blue * 255),
      alpha: alpha2
    };
  }

  // node_modules/motion-dom/dist/es/utils/mix/immediate.mjs
  function mixImmediate(a, b) {
    return (p) => p > 0 ? b : a;
  }

  // node_modules/motion-dom/dist/es/utils/mix/number.mjs
  var mixNumber = (from, to, progress2) => {
    return from + (to - from) * progress2;
  };
  var createNumberMixer = (from, to) => (p) => mixNumber(from, to, p);

  // node_modules/motion-dom/dist/es/utils/mix/color.mjs
  var mixLinearColor = (from, to, v) => {
    const fromExpo = from * from;
    const expo = v * (to * to - fromExpo) + fromExpo;
    return expo < 0 ? 0 : Math.sqrt(expo);
  };
  var colorTypes = [hex, rgba, hsla];
  var getColorType = (v) => colorTypes.find((type) => type.test(v));
  function asRGBA(color2) {
    const type = getColorType(color2);
    if (!type) {
      warning(false, `'${color2}' is not an animatable color. Use the equivalent color code instead.`, "color-not-animatable");
      return false;
    }
    let model = type.parse(color2);
    if (type === hsla) {
      model = hslaToRgba(model);
    }
    return model;
  }
  var mixColor = (from, to) => {
    const fromRGBA = asRGBA(from);
    const toRGBA = asRGBA(to);
    if (!fromRGBA || !toRGBA) {
      return mixImmediate(from, to);
    }
    const blended = { ...fromRGBA };
    return (v) => {
      blended.red = mixLinearColor(fromRGBA.red, toRGBA.red, v);
      blended.green = mixLinearColor(fromRGBA.green, toRGBA.green, v);
      blended.blue = mixLinearColor(fromRGBA.blue, toRGBA.blue, v);
      blended.alpha = mixNumber(fromRGBA.alpha, toRGBA.alpha, v);
      return rgba.transform(blended);
    };
  };

  // node_modules/motion-dom/dist/es/utils/mix/visibility.mjs
  var invisibleValues = /* @__PURE__ */ new Set(["none", "hidden"]);
  function mixVisibility(origin, target) {
    if (invisibleValues.has(origin)) {
      return (p) => p <= 0 ? origin : target;
    } else {
      return (p) => p >= 1 ? target : origin;
    }
  }

  // node_modules/motion-dom/dist/es/utils/mix/complex.mjs
  function getMixer(a) {
    if (typeof a === "number") {
      return createNumberMixer;
    } else if (typeof a === "string") {
      return isCSSVariableToken(a) ? mixImmediate : color.test(a) ? mixColor : mixComplex;
    } else if (Array.isArray(a)) {
      return mixArray;
    } else if (typeof a === "object") {
      return color.test(a) ? mixColor : mixObject;
    }
    return mixImmediate;
  }
  function mixArray(a, b) {
    const output = [...a];
    const numValues = output.length;
    const blendValue = a.map((v, i) => getMixer(v)(v, b[i]));
    return (p) => {
      for (let i = 0; i < numValues; i++) {
        output[i] = blendValue[i](p);
      }
      return output;
    };
  }
  function mixObject(a, b) {
    const output = { ...a, ...b };
    const blendValue = {};
    for (const key in output) {
      if (a[key] !== void 0 && b[key] !== void 0) {
        blendValue[key] = getMixer(a[key])(a[key], b[key]);
      }
    }
    return (v) => {
      for (const key in blendValue) {
        output[key] = blendValue[key](v);
      }
      return output;
    };
  }
  function matchOrder(origin, target) {
    const orderedOrigin = [];
    const pointers = { color: 0, var: 0, number: 0 };
    for (let i = 0; i < target.values.length; i++) {
      const type = target.types[i];
      const originIndex = origin.indexes[type][pointers[type]];
      const originValue = origin.values[originIndex] ?? 0;
      orderedOrigin[i] = originValue;
      pointers[type]++;
    }
    return orderedOrigin;
  }
  var mixComplex = (origin, target) => {
    const originStats = analyseComplexValue(origin);
    const targetStats = analyseComplexValue(target);
    const canInterpolate = originStats.indexes.var.length === targetStats.indexes.var.length && originStats.indexes.color.length === targetStats.indexes.color.length && originStats.indexes.number.length >= targetStats.indexes.number.length;
    if (canInterpolate) {
      if (invisibleValues.has(origin) && !targetStats.values.length || invisibleValues.has(target) && !originStats.values.length) {
        return mixVisibility(origin, target);
      }
      return pipe(mixArray(matchOrder(originStats, targetStats), targetStats.values), buildTransformer(targetStats));
    } else {
      warning(true, `Complex values '${origin}' and '${target}' too different to mix. Ensure all colors are of the same type, and that each contains the same quantity of number and color values. Falling back to instant transition.`, "complex-values-different");
      return mixImmediate(origin, target);
    }
  };

  // node_modules/motion-dom/dist/es/utils/mix/index.mjs
  var unitValue = /^(-?(?:\d+(?:\.\d*)?|\.\d+))([a-z%]*)$/iu;
  function mixUnit(from, to) {
    const a = unitValue.exec(from);
    if (!a)
      return;
    const b = unitValue.exec(to);
    if (!b || a[2] !== b[2])
      return;
    const unit = a[2];
    const origin = parseFloat(a[1]);
    const target = parseFloat(b[1]);
    return (p) => sanitize(mixNumber(origin, target, p)) + unit;
  }
  function mix(from, to, p) {
    if (typeof from === "number" && typeof to === "number" && typeof p === "number") {
      return mixNumber(from, to, p);
    }
    if (typeof from === "string" && typeof to === "string") {
      const mixer2 = mixUnit(from, to);
      if (mixer2)
        return mixer2;
    }
    const mixer = getMixer(from);
    return mixer(from, to);
  }

  // node_modules/motion-dom/dist/es/utils/interpolate.mjs
  function createMixers(output, ease2, customMixer) {
    const mixers = [];
    const mixerFactory = MotionGlobalConfig.mix || mix;
    const numMixers = output.length - 1;
    for (let i = 0; i < numMixers; i++) {
      let mixer = customMixer?.(output[i], output[i + 1]) || mixerFactory(output[i], output[i + 1]);
      if (ease2) {
        const easingFunction = Array.isArray(ease2) ? ease2[i] || noop : ease2;
        mixer = pipe(easingFunction, mixer);
      }
      mixers.push(mixer);
    }
    return mixers;
  }
  function interpolate(input, output, { clamp: isClamp = true, ease: ease2, mixer } = {}) {
    const inputLength = input.length;
    invariant(inputLength === output.length, "Both input and output ranges must be the same length", "range-length");
    if (inputLength === 1)
      return () => output[0];
    if (inputLength === 2 && output[0] === output[1])
      return () => output[1];
    const isZeroDeltaRange = input[0] === input[1];
    if (input[0] > input[inputLength - 1]) {
      input = [...input].reverse();
      output = [...output].reverse();
    }
    const mixers = createMixers(output, ease2, mixer);
    const numMixers = mixers.length;
    const interpolator = (v) => {
      if (isZeroDeltaRange && v < input[0])
        return output[0];
      let i = 0;
      if (numMixers > 1) {
        for (; i < input.length - 2; i++) {
          if (v < input[i + 1])
            break;
        }
      }
      const progressInRange = progress(input[i], input[i + 1], v);
      return mixers[i](progressInRange);
    };
    return isClamp ? (v) => interpolator(clamp(input[0], input[inputLength - 1], v)) : interpolator;
  }

  // node_modules/motion-dom/dist/es/animation/keyframes/offsets/default.mjs
  function defaultOffset(arr) {
    const offset = [0];
    const remaining = arr.length - 1;
    for (let i = 1; i <= remaining; i++)
      offset.push(i / remaining);
    return offset;
  }

  // node_modules/motion-dom/dist/es/animation/keyframes/offsets/time.mjs
  function convertOffsetToTimes(offset, duration) {
    return offset.map((o) => o * duration);
  }

  // node_modules/motion-dom/dist/es/animation/generators/keyframes.mjs
  function defaultEasing(values, easing) {
    return values.map(() => easing || easeInOut).splice(0, values.length - 1);
  }
  function keyframes(options) {
    return createKeyframes(options, mix, interpolate);
  }
  function createKeyframes({ duration = 300, keyframes: keyframeValues, times, ease: ease2 = "easeInOut", mixer: transitionMixer }, createMixer, interpolateValues) {
    const customMixer = typeof keyframeValues[0] === "number" ? void 0 : transitionMixer;
    const easingFunctions = isEasingArray(ease2) ? ease2.map(easingDefinitionToFunction) : easingDefinitionToFunction(ease2) || easeInOut;
    const state = {
      done: false,
      value: keyframeValues[0]
    };
    let span2 = interpolateValues ? -1 : 0;
    if (interpolateValues && !customMixer) {
      for (let i = 1; i < keyframeValues.length; i++) {
        if (keyframeValues[i] !== keyframeValues[i - 1]) {
          if (span2 >= 0) {
            span2 = -2;
            break;
          }
          span2 = i - 1;
        }
      }
    }
    const offsets = times && times.length === keyframeValues.length ? times : defaultOffset(keyframeValues);
    if (span2 >= 0 || !interpolateValues) {
      const from = offsets[span2] * duration;
      const to = offsets[span2 + 1] * duration;
      const origin = keyframeValues[span2];
      const target = keyframeValues[span2 + 1];
      const ease3 = Array.isArray(easingFunctions) ? easingFunctions[span2] : easingFunctions;
      const mixer = (MotionGlobalConfig.mix || createMixer)(origin, target);
      const last2 = keyframeValues.length - 2;
      return {
        calculatedDuration: duration,
        next: (t) => {
          state.value = span2 && t < from ? mixer(0) : span2 < last2 && (t >= to || !duration) ? typeof target === "number" ? target : mixer(1) : mixer(ease3(t >= to || !duration ? 1 : t <= from ? 0 : (t - from) / (to - from)));
          state.done = t >= duration;
          return state;
        }
      };
    }
    const absoluteTimes = convertOffsetToTimes(offsets, duration);
    const mapTimeToKeyframe = interpolateValues(absoluteTimes, keyframeValues, {
      ease: Array.isArray(easingFunctions) ? easingFunctions : defaultEasing(keyframeValues, easingFunctions),
      mixer: customMixer
    });
    return {
      calculatedDuration: duration,
      next: (t) => {
        state.value = mapTimeToKeyframe(t);
        state.done = t >= duration;
        return state;
      }
    };
  }

  // node_modules/motion-dom/dist/es/animation/utils/replace-transition-type.mjs
  var transitionTypeMap = {
    decay: inertia,
    inertia,
    spring
  };
  function replaceTransitionType(transition, tween) {
    const { type } = transition;
    if (typeof type === "string") {
      transition.type = type === "tween" || type === "keyframes" ? tween : transitionTypeMap[type];
    }
  }

  // node_modules/motion-dom/dist/es/animation/track.mjs
  function initTrack(track, isLazy) {
    const { options } = track;
    replaceTransitionType(options, keyframes);
    const { type, repeat = 0, repeatDelay = 0, repeatType, velocity = 0 } = options;
    let { keyframes: keyframes$1 } = options;
    const generatorFactory = type || keyframes;
    if (isLazy && generatorFactory === keyframes && repeatType !== "mirror") {
      setDurations(track, options.duration ?? 300, repeat, repeatDelay);
      track.generator = void 0;
      track.mixKeyframes = void 0;
      return;
    }
    if (generatorFactory !== keyframes) {
      invariant(keyframes$1.length <= 2, `Only two keyframes currently supported with spring and inertia animations. Trying to animate ${keyframes$1}`, "spring-two-frames");
    }
    track.mixKeyframes = void 0;
    if (generatorFactory !== keyframes && typeof keyframes$1[0] !== "number") {
      const mixer = options.mixer?.(keyframes$1[0], keyframes$1[1]) || mix(keyframes$1[0], keyframes$1[1]);
      track.mixKeyframes = (t) => mixer(t / 100);
      keyframes$1 = [0, 100];
    }
    const generator = generatorFactory(keyframes$1 === options.keyframes ? options : { ...options, keyframes: keyframes$1 });
    if (repeatType === "mirror") {
      track.mirroredGenerator = generatorFactory({
        ...options,
        keyframes: [...keyframes$1].reverse(),
        velocity: -velocity
      });
    }
    if (generator.calculatedDuration === null) {
      generator.calculatedDuration = calcGeneratorDuration(generator);
    }
    setDurations(track, generator.calculatedDuration, repeat, repeatDelay);
    track.generator = generator;
  }
  function setDurations(track, calculatedDuration, repeat, repeatDelay) {
    track.calculatedDuration = calculatedDuration;
    track.resolvedDuration = calculatedDuration + repeatDelay;
    track.totalDuration = track.resolvedDuration * (repeat + 1) - repeatDelay;
  }
  function generateTrack(track, currentTime, isInDelayPhase) {
    const { generator, totalDuration, mixKeyframes, mirroredGenerator, resolvedDuration } = track;
    const { keyframes: keyframes2, repeat, repeatType, repeatDelay } = track.options;
    if (isInDelayPhase) {
      const state2 = track.delayState || (track.delayState = {
        done: false,
        value: void 0
      });
      state2.value = keyframes2[0];
      return state2;
    }
    let elapsed = currentTime;
    let frameGenerator = generator;
    if (repeat) {
      const progress2 = Math.min(currentTime, totalDuration) / resolvedDuration;
      let currentIteration = Math.floor(progress2);
      let iterationProgress = progress2 % 1;
      if (!iterationProgress && progress2 >= 1) {
        iterationProgress = 1;
      }
      iterationProgress === 1 && currentIteration--;
      currentIteration = Math.min(currentIteration, repeat + 1);
      if (currentIteration % 2) {
        if (repeatType === "reverse") {
          iterationProgress = 1 - iterationProgress;
          if (repeatDelay) {
            iterationProgress -= repeatDelay / resolvedDuration;
          }
        } else if (repeatType === "mirror") {
          frameGenerator = mirroredGenerator;
        }
      }
      elapsed = clamp(0, 1, iterationProgress) * resolvedDuration;
    }
    const state = frameGenerator.next(elapsed);
    if (mixKeyframes) {
      state.value = mixKeyframes(state.value);
    }
    return state;
  }

  // node_modules/motion-dom/dist/es/animation/utils/resolve-start-time.mjs
  var MAX_START_DELAY = 40;
  var resolveStartTime = (startTime, now2) => now2 - startTime > MAX_START_DELAY && !MotionGlobalConfig.useManualTiming ? now2 : startTime;

  // node_modules/motion-dom/dist/es/animation/utils/notify-inspector.mjs
  function baseRecord(kind, animation) {
    return {
      kind,
      animation,
      timestamp: time.now(),
      frameTimestamp: frameData.timestamp,
      frameIsProcessing: frameData.isProcessing
    };
  }
  var isInspected = () => Boolean(globalThis.__MOTION_INSPECT__);
  function notifyAnimationStart(animation, options, transition) {
    const notify = globalThis.__MOTION_INSPECT__;
    if (!notify)
      return;
    try {
      notify({
        ...baseRecord("animation-start", animation),
        options: transition ? { ...options, ...transition } : options
      });
    } catch {
    }
  }

  // node_modules/motion-dom/dist/es/animation/utils/WithPromise.mjs
  var WithPromise = class {
    constructor() {
      this.isResolved = false;
    }
    get finished() {
      return this._finished || (this._finished = this.isResolved ? Promise.resolve() : new Promise((resolve2) => {
        this._resolve = resolve2;
      }));
    }
    /** @internal */
    updateFinished() {
      this._finished = this._resolve = void 0;
      this.isResolved = false;
    }
    /** @internal */
    notifyFinished() {
      this.isResolved = true;
      this._resolve?.();
    }
    /**
     * Allows the animation to be awaited.
     *
     * @deprecated Use `finished` instead.
     */
    then(onResolve, onReject) {
      return this.finished.then(onResolve, onReject);
    }
  };

  // node_modules/motion-dom/dist/es/animation/waapi/transforms/registry.mjs
  var transformGroups = /* @__PURE__ */ new WeakMap();
  var repaintHook = {};

  // node_modules/motion-dom/dist/es/animation/waapi/transforms/groups.mjs
  var accelerated = /* @__PURE__ */ new Set();
  var compositorLayers = 0;
  var setCompositorLayer = (layer, isLayer) => {
    isLayer ? accelerated.add(layer) : accelerated.delete(layer);
    compositorLayers = accelerated.size;
  };
  var repaintLimit = 6;
  var repainted = /* @__PURE__ */ new Map();
  var repainting = /* @__PURE__ */ new Map();
  var isMany = (elements) => elements.size >= repaintLimit;
  var isHeavy = () => isMany(repainting) || isMany(repainted);
  var held = /* @__PURE__ */ new Set();
  var interval = 1e3 / 60;
  var average = interval;
  var others = 0;
  var work = 0;
  var lastTime = 0;
  var frameEnd = 0;
  var workTime = 0;
  var busyTime = 0;
  var probeTime = 0;
  var port;
  var endFrame = () => frameEnd = performance.now();
  var probeDelay = 4;
  var probe = () => {
    const now2 = performance.now();
    if (!lastTime || now2 - frameEnd > 500)
      return probeTime = 0;
    busyTime += Math.max(now2 - probeTime - probeDelay - 1, 0);
    probeTime = now2;
    setTimeout(probe, probeDelay);
  };
  var layerLimits = { computer: 2e3, touch: 100, max: 500 };
  var touch;
  var isTouch = () => typeof matchMedia !== "undefined" && (touch || (touch = matchMedia("(pointer:coarse)"))).matches;
  var isOver = (limit) => Math.max(repainting.size, repainted.size) > limit;
  var isOverLimit = () => isOver(isTouch() ? layerLimits.touch : layerLimits.computer);
  var isBlocked = (by) => average > interval * by && others > (isOver(layerLimits.max) && isTouch() ? isOver(layerLimits.max * 2) ? Infinity : interval : Math.max(interval, work) / 4);
  var isAway = false;
  var wait = 0;
  var calm = 0;
  var calmFrames = 30;
  var release = (layer) => layer.schedule(true);
  var move = (away) => {
    isAway = away;
    wait = 12;
    calm = 0;
    if (away) {
      held.forEach(release);
      held.clear();
    } else {
      accelerated.forEach(holdLayer);
    }
  };
  var judge = () => {
    const { timestamp } = frameData;
    if (lastTime && timestamp - lastTime < 500) {
      average += (Math.min(timestamp - lastTime, 100) - average) * 0.1;
      others += (Math.max(busyTime - workTime, 0) - others) * 0.1;
      work += (workTime - work) * 0.1;
      interval = Math.max(4, Math.min(interval, average));
    }
    lastTime = timestamp;
    busyTime = 0;
    workTime = (frameEnd = performance.now()) - timestamp;
    if (!port && typeof MessageChannel !== "undefined" && typeof requestAnimationFrame !== "undefined") {
      const channel2 = new MessageChannel();
      port = channel2.port2;
      channel2.port1.onmessage = () => {
        workTime += performance.now() - frameEnd;
        requestAnimationFrame(endFrame);
      };
    }
    if (!probeTime) {
      probeTime = frameEnd;
      setTimeout(probe, probeDelay);
    }
    port?.postMessage(0);
    if (wait && --wait)
      return;
    if (!isAway) {
      isBlocked(1.25) ? move(true) : accelerated.forEach(holdLayer);
    } else if (isBlocked(1.1)) {
      calm = 0;
    } else if (++calm >= calmFrames) {
      calmFrames *= 2;
      move(false);
    }
  };
  var holdTransforms = (layer) => !!(repaintHook.mark = markRepaint) && isHeavy() && !isAway && isOverLimit() && !!held.add(layer);
  var holdLayer = (layer) => layer.isScrolling || holdTransforms(layer) && layer.demote(true);
  var forgetLayer = (layer) => held.delete(layer);
  var nextFrame = () => {
    repainted = repainting;
    repainting = /* @__PURE__ */ new Map();
    repainted.forEach((value, element) => value?.animation?.state === "running" && repainting.set(element, value));
    if (isHeavy() && isOverLimit()) {
      judge();
    } else {
      move(true);
      isAway = false;
      wait = lastTime = others = work = 0;
      average = interval = 1e3 / 60;
      calmFrames = 30;
    }
    repainted.size ? frame.postRender(nextFrame) : lastTime = 0;
  };
  var markRepaint = (element, value) => {
    if (repainting.has(element)) {
      value && repainting.set(element, value);
      return;
    }
    repainting.size || frame.postRender(nextFrame);
    repainting.set(element, value);
  };

  // node_modules/motion-dom/dist/es/animation/MultiValueAnimation.mjs
  var ValueTrack = class extends WithPromise {
    constructor(parent, options, value, plan, onDone) {
      super();
      this.parent = parent;
      this.options = options;
      this.value = value;
      this.plan = plan;
      this.onDone = onDone;
      this.name = options.name;
      this.calculatedDuration = this.resolvedDuration = this.totalDuration = 0;
      this.stop = () => stopTrack(this);
    }
    /**
     * Set the value, and call the transition's onUpdate.
     */
    update(latest) {
      this.value.set(latest);
      this.plan.transition.onUpdate?.(latest);
    }
    /**
     * Keyframes are resolved: work out the generator and durations.
     */
    init() {
      this.resolver = void 0;
      if (this.isStopped)
        return;
      this.isReady = true;
      if (this.composition) {
        this.canAccelerate = this.composition.canAccelerate(this.options);
      }
      initTrack(this, this.canAccelerate);
      this.parent.onTrackReady(this);
      this.composition && this.parent.state === "running" && joinTrack(this);
    }
    /**
     * Its time in ms, delay included: the shared clock's, or where a
     * native scroll timeline has it.
     */
    at(timestamp) {
      return (this.scrollTimeline && this.group?.scrollTime(this)) ?? timeOf(this.parent, this, at(this.parent, timestamp));
    }
    sampleAt(timestamp, resolved) {
      return this.sampleTime(this.at(timestamp), resolved);
    }
    /**
     * Its value at a time in ms, delay included. Past its end that's its
     * final keyframe, unless `sampled`, which reads its generator there
     * too.
     */
    sampleTime(t, resolved, sampled) {
      this.generator || initTrack(this);
      const { options, totalDuration } = this;
      t -= options.delay || 0;
      return !sampled && t >= totalDuration && options.type !== inertia ? getFinalKeyframe(options.keyframes, options, resolved ? void 0 : options.finalKeyframe) : generateTrack(this, Math.max(t, 0), t < 0).value;
    }
    /**
     * Whether its group runs it on the compositor.
     */
    isAccelerated() {
      const { group } = this;
      return group && !group.isJS && this.canAccelerate && !this.isDone && group.tracks.has(this);
    }
    /**
     * A `transform` moves from WAAPI to the main thread, while too many
     * elements repaint.
     */
    demote() {
      const { parent } = this;
      if (!this.native)
        return;
      release2(parent, this);
      this.generator || initTrack(this);
      parent.state === "running" && parent.driver?.start();
    }
    /**
     * And back, from where the clock has it. One that follows a timeline
     * from the main thread stays there, as WAAPI would run it on a clock.
     */
    schedule() {
      const { parent, pooled } = this;
      if (this.native || this.isDone || this.isStopped || parent.isStopped || parent.isCancelled || parent.unfollow || !pooled)
        return;
      try {
        const native = playPooled(this, ...pooled);
        native.playbackRate = parent.playbackSpeed;
        syncNative(parent, native);
      } catch {
      }
    }
    /**
     * Write where the compositor has it, and its velocity, to the value.
     */
    sync() {
      setNow(this, (timestamp) => this.sampleAt(timestamp, true));
    }
    /**
     * What a group of animations holds for this value: the shared animation, while
     * the value plays in it.
     */
    get grouped() {
      return this.parent;
    }
    /**
     * The value now, while WAAPI plays it and doesn't set it.
     */
    liveValue() {
      return this.native && !this.isDone || this.isAccelerated() ? this.sampleAt(time.now()) : void 0;
    }
    get state() {
      return this.isDone ? "finished" : this.isStopped ? "idle" : this.parent.state;
    }
    get startTime() {
      return this.parent.startTime;
    }
    get speed() {
      return this.parent.playbackSpeed;
    }
    set speed(newSpeed) {
      this.parent.speed = newSpeed;
    }
    /**
     * Finish this value now, at its end, or played backwards, its start.
     * Inertia has no target to end at, only where it is by now.
     */
    complete() {
      if (this.isDone)
        return;
      this.update(this.options.type === inertia ? this.sampleAt(time.now()) : endTrack(this));
      finishTrack(this);
    }
  };
  function joinTrack(track) {
    anchor(track.parent, time.now());
    const group = track.group = track.composition.join(track);
    group.isJS || group.schedule(false);
  }
  function finishTrack(track) {
    const { parent, group } = track;
    track.isDone || parent.numDone++;
    track.isDone = true;
    track.notifyFinished();
    track.onDone();
    track.pooled && forgetLayer(track);
    track.plan.transition.onComplete?.();
    group && !group.isFinishing && group.release(track);
    (track.native || group) && check(parent);
  }
  function endTrack(track) {
    const { options } = track;
    return getFinalKeyframe(options.keyframes, options, options.finalKeyframe, track.parent.playbackSpeed);
  }
  function stopTrack(track) {
    if (track.isStopped)
      return;
    track.parent.state === "idle" || track.options.onStop?.();
    track.isStopped = true;
    track.resolver?.cancel();
    endValue(track);
    removeTrack(track.parent, track);
  }
  var timelineSupport = {};
  var MultiValueAnimation = class extends WithPromise {
    constructor(driver) {
      super();
      this.state = "idle";
      this.playbackSpeed = 1;
      this.tracks = [];
      this.startTime = this.holdTime = null;
      this.calculatedDuration = this.totalDuration = this.currentTime = this.numPending = this.numDone = this.numOut = 0;
      this.options = { driver };
      this.stop = () => this.stopAnimation();
    }
    updateTime(timestamp) {
      this.currentTime = this.holdTime ?? Math.round(timestamp - this.startTime) * this.playbackSpeed;
    }
    /**
     * Add a value. Its track joins the clock once init() is called with
     * its keyframes resolved.
     */
    add(options, value, plan, onComplete) {
      const track = new ValueTrack(this, options, value, plan, onComplete);
      this.tracks.push(track);
      this.numPending++;
      return track;
    }
    onTrackReady(track, handle = track) {
      notifyAnimationStart(handle, track.options);
      this.numPending--;
      this.js?.start();
      const { calculatedDuration, totalDuration, options } = track;
      if (calculatedDuration > this.calculatedDuration) {
        this.calculatedDuration = calculatedDuration;
      }
      const end = totalDuration + (options.delay || 0);
      if (end > this.totalDuration)
        this.totalDuration = end;
    }
    /**
     * Start the clock, once every value is added.
     */
    start() {
      run(this);
      this.options.autoplay === false ? hold(this) : regroup(this, false, true);
      natives(this, (native) => syncNative(this, native));
    }
    /**
     * Play a track on WAAPI, pooled with the animation's other WAAPI values:
     * the shared animation controls each one directly, with timing worked out once
     * for the plan.
     */
    pool(track, element, timing) {
      if (track.name === "transform" && !timing[0].pseudoElement) {
        track.pooled = [element, timing];
        if (holdTransforms(track))
          return track.init();
      }
      track.resolver = void 0;
      const key = poolKey(track, timing);
      let native;
      if (key && last?.[0] === this && last[1] === element && last[2] === key) {
        last[4][track.name] = track.options.keyframes;
        native = last[3];
        shares.set(native, (shares.get(native) || 1) + 1);
        native.effect.setKeyframes(last[4]);
        watch(track.native = native, track);
      } else {
        native = playPooled(track, element, timing);
        if (key && native.effect.setKeyframes) {
          last || queueMicrotask(() => last = void 0);
          last = [this, element, key, native, played];
        }
      }
      const { duration, iterations } = timing[0];
      track.calculatedDuration = track.resolvedDuration = duration;
      track.totalDuration = duration * iterations;
      track.isReady = true;
      this.onTrackReady(track);
      syncNative(this, native);
    }
    /**
     * Run the clock again, for values that move to the main thread.
     */
    get js() {
      return this.isOffloaded ? this.driver : void 0;
    }
    tick(timestamp) {
      if (this.startTime === null)
        return void 0;
      anchor(this, timestamp);
      const { playbackSpeed: speed, holdTime, totalDuration, tracks } = this;
      if (speed) {
        this.startTime = Math.min(this.startTime, speed > 0 ? timestamp : timestamp - totalDuration / speed);
      }
      this.updateTime(timestamp);
      const clockTime = this.currentTime;
      const isForwards = speed >= 0;
      const isUnheld = holdTime === null;
      const isFinished = this.state === "finished" && isUnheld;
      const isRunning = this.state === "running" && isUnheld;
      const currentSpan = span(this);
      let numActive = this.numPending;
      let numOff = 0;
      let hasTime = false;
      for (let i = 0; i < tracks.length; i++) {
        const track = tracks[i];
        if (track.isDone || track.isStopped || !track.isReady)
          continue;
        const { options } = track;
        const delay = options.delay || 0;
        const trackDuration = track.totalDuration;
        const timeWithoutDelay = timeOf(this, track, clockTime, currentSpan) - (isForwards ? delay : -delay);
        const isInDelayPhase = isForwards ? timeWithoutDelay < 0 : timeWithoutDelay > trackDuration;
        const t = isFinished ? trackDuration : Math.max(timeWithoutDelay, 0);
        if (!hasTime) {
          hasTime = true;
          this.currentTime = t;
        }
        if (track.native || !isFinished && !this.isCancelling && track.isAccelerated()) {
          numActive++;
          numOff++;
          continue;
        }
        if (isInDelayPhase && !isFinished && track.value.get?.() === options.keyframes[0] && !track.plan.transition.onUpdate && !track.value.passiveEffect) {
          numActive++;
          continue;
        }
        track.generator || initTrack(track);
        const state = generateTrack(track, t, isInDelayPhase);
        let { value } = state;
        const done = !isInDelayPhase && (isForwards ? track.calculatedDuration < Infinity ? t >= trackDuration : state.done : t <= 0);
        const isTrackFinished = isFinished || isRunning && done;
        if (isTrackFinished && options.type !== inertia) {
          value = endTrack(track);
        }
        track.update(value);
        if (isTrackFinished) {
          finishTrack(track);
        } else {
          numActive++;
        }
      }
      if (this.numOut) {
        this.tracks = tracks.filter((track) => !track.isStopped);
        this.numOut = 0;
      }
      this.isOffloaded = numActive > 0 && numActive === numOff;
      if (!numActive && (isRunning || isFinished))
        this.finish();
      return void 0;
    }
    finish() {
      teardown(this, "finished");
      check(this);
    }
    stopAnimation() {
      for (const track of this.tracks) {
        track.isStopped || leave(this, track);
      }
      this.isStopped = true;
      endValues(this);
      if (this.state !== "idle") {
        teardown(this);
        fire(this, "onStop");
      }
      leaveGroups(this);
    }
  };
  function at(anim, timestamp) {
    return anim.holdTime ?? Math.round((timestamp - anim.startTime) * anim.playbackSpeed * 1e4) / 1e4;
  }
  function fire(anim, key) {
    for (const track of anim.tracks) {
      track.isStopped || track.options[key]?.();
    }
  }
  var last;
  var played;
  var poolKey = ({ name, plan, options: { delay, times, keyframes: keyframes2 } }, [timing, easing]) => name !== "transform" && name !== "opacity" || timing.pseudoElement || easing || times ? "" : [
    timing.duration,
    timing.easing,
    timing.iterations,
    timing.direction,
    delay,
    /**
     * Keyframe counts that differ would be spaced by the
     * browser over both, and a scroll timeline flattens the
     * easing of only some values.
     */
    keyframes2.length,
    plan.base.allowFlatten
  ] + "";
  var shares = /* @__PURE__ */ new WeakMap();
  function playPooled(track, element, [timing, easing]) {
    const { name, keyframes: keyframes2, times, delay } = track.options;
    const frames = played = {
      [name]: keyframes2
    };
    if (times)
      frames.offset = times;
    if (easing)
      frames.easing = easing;
    const native = animateStyle(element, frames, { ...timing, delay });
    watch(track.native = native, track);
    return native;
  }
  function syncNative(anim, native) {
    if (anim.isCancelled)
      return native.cancel();
    if (anim.startTime === null)
      return;
    if (anim.state === "paused") {
      native.pause();
      native.currentTime = anim.holdTime ?? 0;
    } else {
      native.startTime = anchor(anim, time.now());
      anim.holdTime === null || (native.currentTime = anim.holdTime);
    }
  }
  function anchor(anim, now2) {
    if (anim.startTime === anim.pendingStartTime) {
      anim.startTime = resolveStartTime(anim.startTime, now2);
    }
    anim.pendingStartTime = void 0;
    return anim.startTime;
  }
  function natives(anim, control, all) {
    for (const track of anim.tracks) {
      const { native } = track;
      native && !track.isStopped && (all || !track.isScrolling) && control(native, track);
    }
  }
  function setNow(track, sample) {
    const now2 = time.now();
    const { state, playbackSpeed } = track.parent;
    const current = sample(now2);
    track.value.setWithVelocity(state === "running" && playbackSpeed ? sample(now2 - sampleDelta) : current, current, sampleDelta);
    return current;
  }
  var valueAt = (track, timestamp) => track.sampleTime(track.at(timestamp), false, true);
  function timeOf(anim, { calculatedDuration, options }, clockTime, currentSpan = span(anim)) {
    return currentSpan ? clockTime * (calculatedDuration + (options.delay || 0)) / currentSpan : clockTime;
  }
  function span(anim) {
    return anim.unfollow && secondsToMilliseconds(anim.iterationDuration);
  }
  function release2(anim, track) {
    const native = track.native;
    const isPseudo = track.options.pseudoElement;
    track.native = void 0;
    watch(native, track, false);
    if (last?.[3] === native)
      last = void 0;
    const remaining = (shares.get(native) || 1) - 1;
    const isShared = remaining > 0;
    if (isShared)
      shares.set(native, remaining);
    isShared && native.effect.setKeyframes(native.effect.getKeyframes().map(({ [track.name]: _, ...keyframe }) => keyframe));
    if (!track.isDone && anim.startTime !== null) {
      const current = setNow(track, (timestamp) => valueAt(track, timestamp));
      isPseudo || commit(track, current);
    }
    isPseudo || isShared || native.cancel();
  }
  function check(anim) {
    if (anim.numDone < anim.tracks.length - anim.numOut)
      return;
    if (anim.startTime !== null) {
      anim.currentTime = anim.playbackSpeed < 0 ? 0 : anim.totalDuration;
      teardown(anim, "finished");
    }
    anim.isInterrupted || anim.notifyFinished();
  }
  function run(anim) {
    const { driver = frameloopDriver, startTime } = anim.options;
    if (!anim.driver) {
      anim.driver = driver((timestamp) => {
        anim.tick(timestamp);
        anim.isOffloaded && anim.driver?.stop();
      });
    }
    fire(anim, "onPlay");
    const now2 = anim.driver.now();
    if (anim.state === "finished") {
      anim.updateFinished();
      anim.startTime = now2 + (anim.playbackSpeed < 0 ? anim.calculatedDuration : 0);
    } else if (anim.holdTime !== null) {
      anim.startTime = now2 - anim.holdTime / (anim.playbackSpeed || 1);
    } else if (!anim.startTime) {
      anim.startTime = startTime ?? (anim.pendingStartTime = now2);
    }
    anim.holdTime = null;
    anim.state = "running";
    anim.driver.start();
  }
  function hold(anim) {
    anim.state = "paused";
    anim.updateTime(time.now());
    anim.holdTime = anim.currentTime;
  }
  function regroup(anim, isSeek, isPlay) {
    for (const track of anim.tracks) {
      const { group } = track;
      if (!track.composition || !track.isReady || track.isStopped || track.isDone || track.scrollTimeline) {
        continue;
      }
      isPlay ? joinTrack(track) : group && !group.isJS && group.schedule(false, isSeek);
    }
  }
  function endValue(track) {
    const { value } = track;
    value.animation === track && (value.animation = void 0);
  }
  function endValues(anim) {
    anim.tracks.forEach(endValue);
  }
  function leaveGroups(anim) {
    for (const track of anim.tracks)
      track.group?.release(track);
  }
  function teardown(anim, nextState = "idle") {
    anim.state = nextState;
    anim.driver?.stop();
    anim.driver = void 0;
    anim.startTime = anim.holdTime = null;
  }
  function leave(anim, track) {
    track.pooled && forgetLayer(track);
    if (track.native) {
      release2(anim, track);
    } else if (track.isAccelerated()) {
      track.sync();
    } else {
      const now2 = time.now();
      if (track.isReady && !track.isDone && anim.startTime !== null && track.value.updatedAt !== now2) {
        track.value.updatedAt = now2;
        track.update(valueAt(track, now2));
      }
    }
  }
  function removeTrack(anim, track) {
    leave(anim, track);
    track.group?.release(track);
    if (!track.isReady)
      anim.numPending--;
    if (track.isDone) {
      track.isDone = false;
      anim.numDone--;
    }
    anim.isInterrupted = true;
    anim.numOut++;
    if (anim.numOut === anim.tracks.length)
      teardown(anim);
  }
  function onNativeFinish() {
    const tracks = this.tracks;
    watch(this);
    if (!tracks[0].options.pseudoElement) {
      for (const track of tracks) {
        const keyframe = endTrack(track);
        track.update(keyframe);
        commit(track, keyframe);
      }
      this.cancel();
    }
    tracks.forEach((track) => track.isStopped || finishTrack(track));
  }
  var commit = (track, value) => {
    const element = track.value.owner.current;
    element && setStyle(element, track.name, value);
  };
  function watch(native, track, isOn = true) {
    let tracks = native.tracks || [];
    for (const other of track ? [track] : tracks) {
      other.pooled && setCompositorLayer(other, !!track && isOn);
    }
    tracks = track ? tracks.filter((other) => other !== track).concat(isOn ? track : []) : [];
    native.tracks = tracks.length ? tracks : void 0;
    native.onfinish = tracks.length ? onNativeFinish : null;
  }

  // node_modules/motion-dom/dist/es/utils/supports/flags.mjs
  var supportsFlags = {};

  // node_modules/motion-dom/dist/es/utils/supports/memo.mjs
  function memoSupports(callback, supportsFlag) {
    const memoized = memo(callback);
    return () => supportsFlags[supportsFlag] ?? memoized();
  }

  // node_modules/motion-dom/dist/es/utils/supports/scroll-timeline.mjs
  var supportsScrollTimeline = /* @__PURE__ */ memoSupports(() => window.ScrollTimeline !== void 0, "scrollTimeline");

  // node_modules/motion-dom/dist/es/render/dom/parse-transform.mjs
  var radToDeg = (rad) => rad * 180 / Math.PI;
  var rotate = (v) => {
    const angle = radToDeg(Math.atan2(v[1], v[0]));
    return rebaseAngle(angle);
  };
  var matrix2dParsers = {
    x: 4,
    y: 5,
    translateX: 4,
    translateY: 5,
    scaleX: 0,
    scaleY: 3,
    scaleZ: () => 1,
    scale: (v) => (Math.abs(v[0]) + Math.abs(v[3])) / 2,
    rotate,
    rotateZ: rotate,
    skewX: (v) => radToDeg(Math.atan(v[1])),
    skewY: (v) => radToDeg(Math.atan(v[2])),
    skew: (v) => (Math.abs(v[1]) + Math.abs(v[2])) / 2
  };
  var rebaseAngle = (angle) => {
    angle = angle % 360;
    if (angle < 0)
      angle += 360;
    return angle;
  };
  var rotateZ = rotate;
  var scaleX = (v) => Math.hypot(v[0], v[1]);
  var scaleY = (v) => Math.hypot(v[4], v[5]);
  var matrix3dParsers = {
    x: 12,
    y: 13,
    z: 14,
    translateX: 12,
    translateY: 13,
    translateZ: 14,
    scaleX,
    scaleY,
    scaleZ: (v) => Math.hypot(v[8], v[9], v[10]),
    scale: (v) => (scaleX(v) + scaleY(v)) / 2,
    rotateX: (v) => rebaseAngle(radToDeg(Math.atan2(v[6], v[5]))),
    rotateY: (v) => rebaseAngle(radToDeg(Math.atan2(-v[2], v[0]))),
    rotateZ,
    rotate: rotateZ,
    skewX: (v) => radToDeg(Math.atan(v[4])),
    skewY: (v) => radToDeg(Math.atan(v[1])),
    skew: (v) => (Math.abs(v[1]) + Math.abs(v[4])) / 2
  };
  function defaultTransformValue(name) {
    return name.includes("scale") ? 1 : 0;
  }
  function parseValueFromTransform(transform, name) {
    if (!transform || transform === "none") {
      return defaultTransformValue(name);
    }
    const match = transform.match(/^matrix(3d)?\(([-\d.e\s,]+)\)$/u);
    if (!match) {
      return defaultTransformValue(name);
    }
    const valueParser = (match[1] ? matrix3dParsers : matrix2dParsers)[name];
    const values = match[2].split(",").map((v) => parseFloat(v));
    return typeof valueParser === "function" ? valueParser(values) : values[valueParser];
  }
  var isBatching = false;
  var lastInstance;
  var lastTransform;
  function batchTransformReads(read2) {
    isBatching = true;
    try {
      read2();
    } finally {
      isBatching = false;
      lastInstance = lastTransform = void 0;
    }
  }
  var readTransformValue = (instance, name) => {
    if (!isBatching || instance !== lastInstance) {
      lastInstance = instance;
      lastTransform = getComputedStyle(instance).transform || "none";
    }
    return parseValueFromTransform(lastTransform, name);
  };

  // node_modules/motion-dom/dist/es/value/types/complex/filter.mjs
  var maxDefaults = /* @__PURE__ */ new Set([
    "brightness",
    "contrast",
    "saturate",
    "opacity"
  ]);
  function applyDefaultFilter(v) {
    const [name, value] = v.slice(0, -1).split("(");
    if (name === "drop-shadow")
      return v;
    const [number2] = value.match(floatRegex) || [];
    if (!number2)
      return v;
    const unit = value.replace(number2, "");
    let defaultValue = maxDefaults.has(name) ? 1 : 0;
    if (number2 !== value)
      defaultValue *= 100;
    return name + "(" + defaultValue + unit + ")";
  }
  var functionRegex = /\b([a-z-]*)\(.*?\)/gu;
  var filter = /* @__PURE__ */ Object.assign({}, complex, {
    getAnimatableNone: (v) => {
      const functions = v.match(functionRegex);
      return functions ? functions.map(applyDefaultFilter).join(" ") : v;
    }
  });

  // node_modules/motion-dom/dist/es/value/types/complex/mask.mjs
  var mask = /* @__PURE__ */ Object.assign({}, complex, {
    getAnimatableNone: (v) => {
      const parsed = complex.parse(v);
      const transformer = complex.createTransformer(v);
      return transformer(parsed.map((v2) => typeof v2 === "number" ? 0 : typeof v2 === "object" ? { ...v2, alpha: 1 } : v2));
    }
  });

  // node_modules/motion-dom/dist/es/value/types/utils/animatable-none.mjs
  var lastKey;
  var lastValue;
  var lastNone;
  function getAnimatableNone2(key, value) {
    if (key === lastKey && value === lastValue)
      return lastNone;
    lastNone = (key === "filter" || key === "WebkitFilter" ? filter : key === "mask" || key === "WebkitMask" ? mask : complex).getAnimatableNone(value);
    lastKey = key;
    lastValue = value;
    return lastNone;
  }

  // node_modules/motion-dom/dist/es/animation/keyframes/utils/fill-wildcards.mjs
  function fillWildcards(keyframes2) {
    for (let i = 1; i < keyframes2.length; i++) {
      keyframes2[i] ?? (keyframes2[i] = keyframes2[i - 1]);
    }
  }

  // node_modules/motion-dom/dist/es/render/utils/keys-transform.mjs
  var transformPropOrder = [
    "transformPerspective",
    "x",
    "y",
    "z",
    "translateX",
    "translateY",
    "translateZ",
    "scale",
    "scaleX",
    "scaleY",
    "scaleZ",
    "rotate",
    "rotateX",
    "rotateY",
    "rotateZ",
    "skew",
    "skewX",
    "skewY"
  ];
  var transformProps = /* @__PURE__ */ (() => /* @__PURE__ */ new Set([...transformPropOrder, "pathRotation"]))();

  // node_modules/motion-dom/dist/es/animation/keyframes/utils/unit-conversion.mjs
  var isNumOrPxType = (v) => v === number || v === px;
  var transformKeys = /* @__PURE__ */ new Set(["x", "y", "z"]);
  var nonTranslationalTransformKeys = /* @__PURE__ */ transformPropOrder.filter((key) => !transformKeys.has(key));
  function removeNonTranslationalTransform(visualElement) {
    const removedTransforms = [];
    nonTranslationalTransformKeys.forEach((key) => {
      const value = visualElement.getValue(key);
      if (value !== void 0) {
        const current = value.get();
        const reset = defaultTransformValue(key);
        if (current === reset)
          return;
        removedTransforms.push([key, current]);
        value.set(reset);
      }
    });
    return removedTransforms;
  }
  var boxDependentValues = /* @__PURE__ */ new Set(["bottom", "right"]);
  function measureDimension(computed, measureBox, axis, paddingStart, paddingEnd, boxSizing) {
    const px2 = parseFloat(computed);
    if (!isNaN(px2))
      return px2;
    const { min, max } = measureBox()[axis];
    const size = max - min;
    return boxSizing === "border-box" ? size : size - parseFloat(paddingStart) - parseFloat(paddingEnd);
  }
  var transformX = ({ transform }) => parseValueFromTransform(transform, "x");
  var transformY = ({ transform }) => parseValueFromTransform(transform, "y");
  var positionalValues = {
    // Dimensions
    width: ({ width, paddingLeft = "0", paddingRight = "0", boxSizing }, measureBox) => measureDimension(width, measureBox, "x", paddingLeft, paddingRight, boxSizing),
    height: ({ height, paddingTop = "0", paddingBottom = "0", boxSizing }, measureBox) => measureDimension(height, measureBox, "y", paddingTop, paddingBottom, boxSizing),
    top: ({ top }) => parseFloat(top),
    left: ({ left }) => parseFloat(left),
    bottom: ({ top }, measureBox) => {
      const { y } = measureBox();
      return parseFloat(top) + (y.max - y.min);
    },
    right: ({ left }, measureBox) => {
      const { x } = measureBox();
      return parseFloat(left) + (x.max - x.min);
    },
    // Transform, including translate longform names
    x: transformX,
    y: transformY,
    translateX: transformX,
    translateY: transformY
  };

  // node_modules/motion-dom/dist/es/animation/keyframes/KeyframesResolver.mjs
  var toResolve = /* @__PURE__ */ new Set();
  var isScheduled = false;
  var anyNeedsMeasurement = false;
  var isForced = false;
  function measureAllKeyframes() {
    if (anyNeedsMeasurement) {
      const resolversToMeasure = [];
      const elementsToMeasure = /* @__PURE__ */ new Set();
      const elementsToUntransform = /* @__PURE__ */ new Set();
      toResolve.forEach((resolver) => {
        if (!resolver.needsMeasurement)
          return;
        resolversToMeasure.push(resolver);
        elementsToMeasure.add(resolver.element);
        if (boxDependentValues.has(resolver.name)) {
          elementsToUntransform.add(resolver.element);
        }
      });
      const transformsToRestore = /* @__PURE__ */ new Map();
      elementsToUntransform.forEach((element) => {
        const removedTransforms = removeNonTranslationalTransform(element);
        if (!removedTransforms.length)
          return;
        transformsToRestore.set(element, removedTransforms);
        element.render();
      });
      resolversToMeasure.forEach((resolver) => resolver.measureInitialState());
      elementsToMeasure.forEach((element) => {
        element.render();
        const restore = transformsToRestore.get(element);
        if (restore) {
          restore.forEach(([key, value]) => {
            element.getValue(key)?.set(value);
          });
        }
      });
      resolversToMeasure.forEach((resolver) => resolver.measureEndState());
      resolversToMeasure.forEach((resolver) => {
        if (resolver.suspendedScrollY !== void 0) {
          window.scrollTo(0, resolver.suspendedScrollY);
        }
      });
    }
    anyNeedsMeasurement = false;
    isScheduled = false;
    toResolve.forEach((resolver) => resolver.complete(isForced));
    toResolve.clear();
  }
  function readAllKeyframes() {
    batchTransformReads(() => toResolve.forEach((resolver) => {
      resolver.readKeyframes();
      if (resolver.needsMeasurement) {
        anyNeedsMeasurement = true;
      }
    }));
  }
  function flushKeyframeResolvers() {
    isForced = true;
    readAllKeyframes();
    measureAllKeyframes();
    isForced = false;
  }
  function readOrigin(value, name, target) {
    if (typeof value === "string") {
      if (isNumericalString(value) || isZeroValueString(value)) {
        return parseFloat(value);
      } else if (!complex.test(value) && complex.test(target)) {
        return getAnimatableNone2(name, target);
      }
    }
    return value ?? void 0;
  }
  function setOrigin(motionValue2, origin, element, name) {
    motionValue2.setCurrent(origin);
    if (name && element?.latestValues)
      element.latestValues[name] = origin;
  }
  var KeyframeResolver = class {
    constructor(unresolvedKeyframes, onComplete, name, motionValue2, element, isAsync = false) {
      this.state = "pending";
      this.needsMeasurement = false;
      this.unresolvedKeyframes = [...unresolvedKeyframes];
      this.onComplete = onComplete;
      this.name = name;
      this.motionValue = motionValue2;
      this.element = element;
      this.isAsync = isAsync;
    }
    scheduleResolve() {
      this.state = "scheduled";
      if (this.isAsync) {
        toResolve.add(this);
        if (!isScheduled) {
          isScheduled = true;
          frame.read(readAllKeyframes);
          frame.resolveKeyframes(measureAllKeyframes);
        }
      } else {
        this.readKeyframes();
        this.complete();
      }
    }
    readKeyframes() {
      const { unresolvedKeyframes, name, element, motionValue: motionValue2 } = this;
      if (unresolvedKeyframes[0] === null) {
        const currentValue = motionValue2?.get();
        const finalKeyframe = unresolvedKeyframes[unresolvedKeyframes.length - 1];
        if (currentValue !== void 0) {
          unresolvedKeyframes[0] = currentValue;
        } else if (element && name) {
          const valueAsRead = readOrigin(element.readValue(name, finalKeyframe), name, finalKeyframe);
          if (valueAsRead !== void 0) {
            unresolvedKeyframes[0] = valueAsRead;
          }
        }
        if (unresolvedKeyframes[0] === void 0) {
          unresolvedKeyframes[0] = finalKeyframe;
        }
        if (motionValue2 && currentValue === void 0) {
          const origin = unresolvedKeyframes[0];
          unresolvedKeyframes.some((keyframe) => keyframe !== null && keyframe !== origin) ? setOrigin(motionValue2, origin, element, name) : motionValue2.set(origin);
        }
      }
      fillWildcards(unresolvedKeyframes);
    }
    measureInitialState() {
    }
    measureEndState() {
    }
    complete(isForcedComplete = false) {
      this.state = "complete";
      this.onComplete(this.unresolvedKeyframes, this.finalKeyframe, isForcedComplete);
      toResolve.delete(this);
    }
    cancel() {
      if (this.state === "scheduled") {
        toResolve.delete(this);
        this.state = "pending";
      }
    }
    resume() {
      if (this.state === "pending")
        this.scheduleResolve();
    }
  };

  // node_modules/motion-dom/dist/es/animation/animate/attach-timeline.mjs
  function attachTimeline(animation, timeline) {
    animation.numPending && flushKeyframeResolvers();
    const isNative = timeline.timeline && supportsScrollTimeline();
    let needsFollow = false;
    for (const track of animation.tracks) {
      const { options } = track;
      if (track.isStopped)
        continue;
      isNative && track.schedule();
      const { native } = track;
      if (track.plan.base.allowFlatten) {
        native ? native.effect?.updateTiming({ easing: "linear" }) : (options.type = "keyframes", options.ease = "linear", /**
         * Not that of a spring made into an easing.
         */
        options.duration = track.plan.base.duration, track.isReady && initTrack(track));
      }
      if (native && isNative) {
        watch(native);
        track.isScrolling = true;
        native.timeline = timeline.timeline;
        timeline.onAttach?.(native);
      }
      if (track.composition) {
        isNative && track.canAccelerate ? track.scrollTimeline = timeline : track.observe();
        track.group?.schedule(true);
      }
      if (!track.isScrolling && !track.scrollTimeline)
        needsFollow = true;
    }
    needsFollow && animation.follow(timeline);
    return () => animation.unfollow?.();
  }
  var supportTimelines = () => {
    timelineSupport.attach = attachTimeline;
  };

  // node_modules/motion-dom/dist/es/value/types/utils/get-as-type.mjs
  var getValueAsType = (value, type) => {
    return type && typeof value === "number" ? type.transform(value) : value;
  };

  // node_modules/motion-dom/dist/es/value/types/int.mjs
  var int = {
    test: (v) => typeof v === "number",
    parse: parseFloat,
    transform: Math.round
  };

  // node_modules/motion-dom/dist/es/value/types/maps/transform.mjs
  var transformValueTypes = {
    rotate: degrees,
    /**
     * Internal channel for `transition.path` orientToPath. Composed onto
     * `rotate` at the transform-build sites so the user's `rotate` is
     * never read or overwritten. Not part of `transformPropOrder`.
     */
    pathRotation: degrees,
    rotateX: degrees,
    rotateY: degrees,
    rotateZ: degrees,
    scale,
    scaleX: scale,
    scaleY: scale,
    scaleZ: scale,
    skew: degrees,
    skewX: degrees,
    skewY: degrees,
    distance: px,
    translateX: px,
    translateY: px,
    translateZ: px,
    x: px,
    y: px,
    z: px,
    perspective: px,
    transformPerspective: px,
    opacity: alpha,
    originX: progressPercentage,
    originY: progressPercentage,
    originZ: px
  };

  // node_modules/motion-dom/dist/es/value/types/maps/number.mjs
  var numberValueTypes = /* @__PURE__ */ Object.assign({
    // Border props
    borderWidth: px,
    borderTopWidth: px,
    borderRightWidth: px,
    borderBottomWidth: px,
    borderLeftWidth: px,
    borderRadius: px,
    borderTopLeftRadius: px,
    borderTopRightRadius: px,
    borderBottomRightRadius: px,
    borderBottomLeftRadius: px,
    // Positioning props
    width: px,
    maxWidth: px,
    height: px,
    maxHeight: px,
    top: px,
    right: px,
    bottom: px,
    left: px,
    inset: px,
    insetBlock: px,
    insetBlockStart: px,
    insetBlockEnd: px,
    insetInline: px,
    insetInlineStart: px,
    insetInlineEnd: px,
    // Spacing props
    padding: px,
    paddingTop: px,
    paddingRight: px,
    paddingBottom: px,
    paddingLeft: px,
    paddingBlock: px,
    paddingBlockStart: px,
    paddingBlockEnd: px,
    paddingInline: px,
    paddingInlineStart: px,
    paddingInlineEnd: px,
    margin: px,
    marginTop: px,
    marginRight: px,
    marginBottom: px,
    marginLeft: px,
    marginBlock: px,
    marginBlockStart: px,
    marginBlockEnd: px,
    marginInline: px,
    marginInlineStart: px,
    marginInlineEnd: px,
    // Typography
    fontSize: px,
    // Misc
    backgroundPositionX: px,
    backgroundPositionY: px
  }, transformValueTypes, {
    zIndex: int,
    // SVG
    fillOpacity: alpha,
    strokeOpacity: alpha,
    numOctaves: int
  });

  // node_modules/motion-dom/dist/es/render/html/utils/build-transform.mjs
  var translateAlias = {
    x: "translateX",
    y: "translateY",
    z: "translateZ",
    transformPerspective: "perspective"
  };
  var openers = {};
  var transformFunction = (key, value, valueAsType = getValueAsType(value, transformValueTypes[key])) => (openers[key] || (openers[key] = (translateAlias[key] || key) + "(")) + valueAsType + ")";
  var isDefaultTransform = (key, value) => (typeof value === "number" ? value : parseFloat(value)) === (key.startsWith("scale") ? 1 : 0);
  function buildTransform(latestValues, transform, transformTemplate, keys = transformPropOrder) {
    let transformString = "";
    for (let i = 0; i < keys.length; i++) {
      const key = keys[i];
      const value = latestValues[key];
      if (value === void 0)
        continue;
      const valueAsType = transformTemplate && (transform[key] = getValueAsType(value, numberValueTypes[key]));
      if (!isDefaultTransform(key, value)) {
        transformString += (transformString && " ") + transformFunction(key, value, valueAsType || void 0);
      }
    }
    const pathRotation = latestValues.pathRotation;
    if (pathRotation) {
      transformString += (transformString && " ") + transformFunction("rotate", pathRotation);
    }
    return transformTemplate ? transformTemplate(transform, transformString) : transformString || "none";
  }

  // node_modules/motion-dom/dist/es/animation/waapi/easing/cubic-bezier.mjs
  var cubicBezierAsString = ([a, b, c, d]) => `cubic-bezier(${a}, ${b}, ${c}, ${d})`;

  // node_modules/motion-dom/dist/es/animation/waapi/easing/supported.mjs
  var supportedWaapiEasing = {
    linear: "linear",
    ease: "ease",
    easeIn: "ease-in",
    easeOut: "ease-out",
    easeInOut: "ease-in-out",
    circIn: /* @__PURE__ */ cubicBezierAsString([0, 0.65, 0.55, 1]),
    circOut: /* @__PURE__ */ cubicBezierAsString([0.55, 0, 1, 0.45]),
    backIn: /* @__PURE__ */ cubicBezierAsString([0.31, 0.01, 0.66, -0.59]),
    backOut: /* @__PURE__ */ cubicBezierAsString([0.33, 1.53, 0.69, 0.99])
  };

  // node_modules/motion-dom/dist/es/animation/waapi/utils/accelerated-values.mjs
  var acceleratedValues = /* @__PURE__ */ new Set([
    "opacity",
    "clipPath",
    "filter",
    "transform"
  ]);

  // node_modules/motion-dom/dist/es/animation/waapi/utils/is-browser-color.mjs
  var browserColorFunctions = /^(?:oklch|oklab|lab|lch|color|color-mix|light-dark)\(/;
  var hasBrowserOnlyColors = (keyframes2) => keyframes2.some((keyframe) => typeof keyframe === "string" && browserColorFunctions.test(keyframe));

  // node_modules/motion-dom/dist/es/animation/waapi/utils/needs-mixer.mjs
  var needsMixer = ({ mixer, keyframes: keyframes2 }) => mixer && typeof keyframes2[0] !== "number" && keyframes2.some((keyframe, i) => i && mixer(keyframes2[i - 1], keyframe));

  // node_modules/motion-dom/dist/es/animation/waapi/supports/waapi.mjs
  var colorProperties = /* @__PURE__ */ new Set([
    "color",
    "backgroundColor",
    "outlineColor",
    "fill",
    "stroke",
    "borderColor",
    "borderTopColor",
    "borderRightColor",
    "borderBottomColor",
    "borderLeftColor"
  ]);
  var supportsWaapi = () => !MotionGlobalConfig.useManualTiming && Object.hasOwnProperty.call(Element.prototype, "animate");
  function canAccelerateOptions(options, checkTransformTemplate) {
    const { onUpdate, transformTemplate } = options.motionValue.owner.getProps();
    return !onUpdate && !options.hasOnUpdate && (!checkTransformTemplate || !transformTemplate) && options.type !== "inertia" && !needsMixer(options);
  }
  function supportsBrowserAnimation(options) {
    const { motionValue: motionValue2, name, repeatDelay, repeatType, damping, keyframes: keyframes2 } = options;
    const isAccelerated = Boolean(name && acceleratedValues.has(name));
    if (!isAccelerated && !(name && colorProperties.has(name))) {
      return false;
    }
    const subject = motionValue2?.owner?.current;
    if (!(subject instanceof HTMLElement) && !(subject instanceof SVGElement)) {
      return false;
    }
    return supportsWaapi() && /**
     * Force WAAPI for color properties with browser-only color formats
     * (oklch, oklab, lab, lch, etc.) that the JS animation path can't parse.
     */
    (isAccelerated || hasBrowserOnlyColors(keyframes2)) && !repeatDelay && repeatType !== "mirror" && damping !== 0 && canAccelerateOptions(options, name === "transform");
  }

  // node_modules/motion-dom/dist/es/utils/supports/linear-easing.mjs
  var supportsLinearEasing = /* @__PURE__ */ memoSupports(() => {
    try {
      document.createElement("div").animate({ opacity: 0 }, { easing: "linear(0, 1)" });
    } catch (e) {
      return false;
    }
    return true;
  }, "linearEasing");

  // node_modules/motion-dom/dist/es/animation/waapi/transforms/TransformAnimation.mjs
  var groupSupport = {};
  var maxSamples = 50;
  var timers = /* @__PURE__ */ new Map();
  var after = (at2, now2, callback) => {
    at2 = Math.ceil(at2);
    let due = timers.get(at2);
    if (!due) {
      const callbacks = due = /* @__PURE__ */ new Set();
      timers.set(at2, due);
      setTimeout(() => {
        timers.delete(at2);
        callbacks.forEach((callback2) => callback2());
      }, at2 - now2);
    }
    due.add(callback);
    return () => due.delete(callback);
  };
  var sampleStep = 16;
  var churnWindow = 100;
  var traced = /* @__PURE__ */ new WeakMap();
  var trace = (ease2, samples) => {
    let last2 = traced.get(ease2);
    if (last2?.[0] !== samples) {
      traced.set(ease2, last2 = [samples, generateLinearEasing(ease2, samples + 1, 1)]);
    }
    return last2[1];
  };
  var easingAsString = (ease2, samples) => {
    if (isBezierDefinition(ease2))
      return cubicBezierAsString(ease2);
    const native = typeof ease2 === "string" && supportedWaapiEasing[ease2];
    return native && native[0] !== "c" ? native : trace(easingDefinitionToFunction(ease2), samples);
  };
  var byTime = (a, b) => a - b;
  var getOwner = (options) => options.motionValue.owner;
  var getGroup = (element) => transformGroups.get(element);
  var hasEnded = ({ state }) => state === "idle" || state === "finished";
  var isHeld = (track) => !track.scrollTimeline && (track.parent.holdTime !== null || !track.speed);
  var endTime = (track) => track.startTime + ((track.options.delay || 0) + track.totalDuration) / track.speed;
  var read = (owner, key) => {
    const value = owner.getValue(key);
    return value ? value.get() : owner.latestValues?.[key];
  };
  var toTransform = (values) => {
    let transform = "";
    for (const key in values) {
      transform += transformFunction(key, values[key]) + " ";
    }
    return transform || "none";
  };
  var composition = { canAccelerate: canAccelerateTransform, join: joinGroup };
  var getTransformComposition = (name, motionValue2, composes) => (name !== "pathRotation" && transformProps.has(name) || composes && name !== "transform" && acceleratedValues.has(name)) && motionValue2.owner?.current instanceof HTMLElement && supportsWaapi() && supportsLinearEasing() ? composition : void 0;
  function canAccelerateTransform(options) {
    const owner = getOwner(options);
    return (
      /**
       * A literal transform, or pathRotation, replaces or adds to the
       * transform we'd build. styleEffect builds its own as "none".
       */
      (read(owner, "transform") || "none") === "none" && !read(owner, "pathRotation") && /**
       * Layout animations write transform every frame.
       */
      !owner.projection?.isProjecting() && /**
       * onUpdate, transformTemplate, inertia and custom mixers stay on
       * the main thread. Mixer is asked last, as it's user code.
       */
      canAccelerateOptions(options, true)
    );
  }
  function nativeOf(track, isScroll) {
    const { startTime, calculatedDuration, resolvedDuration, totalDuration, options } = track;
    let { speed } = track;
    const { keyframes: keyframes$1, repeat, repeatType, repeatDelay, type, delay } = options;
    const samples = clamp(2, maxSamples, Math.ceil(calculatedDuration / sampleDelta));
    let { ease: ease2, times } = options;
    let offsets = times || defaultOffset(keyframes$1);
    let easings;
    if (!(resolvedDuration < Infinity) || !speed || repeatType === "mirror" || isScroll && repeat || offsets.length !== keyframes$1.length || offsets[0] || offsets[offsets.length - 1] !== 1 || offsets.some((o, i) => i && o <= offsets[i - 1])) {
      return;
    }
    if (type === keyframes) {
      ease2 ?? (ease2 = "easeInOut");
      easings = offsets.slice(1).map((_, i) => easingAsString(isEasingArray(ease2) ? ease2[i] || "linear" : ease2, samples));
    } else {
      const from = parseFloat(keyframes$1[0]);
      const range = parseFloat(keyframes$1[1]) - from;
      if (!(Math.abs(range) > 0))
        return;
      offsets = [0, 1];
      easings = [
        generateLinearEasing((p) => (parseFloat(track.sampleTime(delay + p * calculatedDuration, true)) - from) / range, samples + 1, 1)
      ];
    }
    let values = keyframes$1;
    let start = startTime + delay / speed;
    let duration = repeat ? resolvedDuration : totalDuration;
    let iterations = repeat + 1;
    const isReversed = repeatType === "reverse";
    const prepend = () => {
      offsets.unshift(0);
      values = [values[0], ...values];
      easings.unshift("linear");
    };
    if (isScroll) {
      if (delay) {
        const share = totalDuration / (delay + totalDuration);
        offsets = offsets.map((o) => 1 - share + o * share);
        prepend();
      }
      start = duration = 0;
      iterations = speed = 1;
    } else if (repeat && repeatDelay) {
      const share = calculatedDuration / resolvedDuration;
      const lead = isReversed ? (1 - share) / 2 : 0;
      offsets = [...offsets.map((o) => lead + o * share), 1];
      values = [...values, values[values.length - 1]];
      easings.push("linear");
      if (isReversed) {
        prepend();
        start -= lead * resolvedDuration / speed;
      }
      iterations -= 1 - share - lead;
    }
    return [
      start,
      duration,
      iterations,
      /**
       * Over a scroll timeline nothing repeats, as checked above.
       */
      repeat && isReversed ? "alternate" : "normal",
      speed,
      offsets,
      values,
      easings
    ];
  }
  var lastComposed;
  var isSameList = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);
  var builds;
  var buildAhead = 100;
  var buildSoon = (build) => {
    builds || queueMicrotask(() => {
      const queue = builds;
      builds = void 0;
      queue.forEach((build2) => build2());
    });
    (builds || (builds = [])).push(build);
  };
  function joinGroup(track) {
    const owner = getOwner(track.options);
    const group = getGroup(owner.current) || createGroup(owner);
    group.tracks.add(track);
    return group;
  }
  function createGroup(owner) {
    const element = owner.current;
    const tracks = /* @__PURE__ */ new Set();
    let statics = {};
    let keys = [];
    let extras = [];
    const committed = /* @__PURE__ */ new Set();
    const built = /* @__PURE__ */ new Map();
    let wakeTimer;
    const wake = () => schedule(true);
    const sleep = (delay) => {
      clearTimeout(wakeTimer);
      delay === void 0 || (wakeTimer = setTimeout(wake, delay));
    };
    let buildAt;
    let native;
    let scrollAnimation;
    let nativeStart = 0;
    let nativeLength = 0;
    let needsBuild = false;
    let isScheduled2 = false;
    let cancelEnd;
    let isComposed = false;
    let isEndOnly = false;
    let isStale = false;
    let isEnded = false;
    let hasChurned = false;
    let lastChurn = -Infinity;
    const has = (key) => {
      for (const track of tracks)
        if (track.name === key)
          return true;
    };
    const commit2 = () => {
      const values = {};
      let hasTransform;
      for (const key of transformPropOrder) {
        const value = read(owner, key);
        if (value !== void 0)
          hasTransform = values[key] = value;
      }
      committed.forEach((key) => {
        const value = read(owner, key);
        if (value !== void 0)
          setStyle(element, key, value);
      });
      hasTransform !== void 0 && setStyle(element, "transform", buildTransform(values, {}));
    };
    const stop = (shouldCommit = true) => {
      shouldCommit && commit2();
      clearTimeout(wakeTimer);
      cancelEnd?.();
      buildAt = void 0;
      if (native) {
        native.onfinish = native.oncancel = null;
        native.cancel();
        native = scrollAnimation = void 0;
        group.isScrolling = false;
        setCompositorLayer(group, false);
      }
    };
    const readStatics = (now2) => {
      const byKey = {};
      statics = {};
      extras = [];
      for (const track of tracks) {
        const { name } = track;
        byKey[name] = track;
        if (!transformProps.has(name)) {
          extras.push(name);
          committed.add(name);
          isHeld(track) && (statics[name] = track.sampleAt(now2));
        }
      }
      keys = transformPropOrder.filter((key) => {
        const track = byKey[key];
        if (track && !isHeld(track))
          return true;
        const value = statics[key] = track ? track.sampleAt(now2) : read(owner, key);
        return value !== void 0 && !isDefaultTransform(key, value);
      });
      return byKey;
    };
    const listsFor = () => {
      const props = keys.length ? { transform: [] } : {};
      for (const key of extras)
        props[key] = [];
      return props;
    };
    const create = (keyframes2, options) => {
      const animation = createStyleAnimation(element, keyframes2, options);
      animation.oncancel = () => native === animation && demote();
      native || setCompositorLayer(group, true);
      return native = animation;
    };
    const compose = (byKey, isScroll) => {
      const natives2 = {};
      let shared;
      let isSpread = false;
      const offsets = [];
      const all = keys.concat(extras);
      const curves = {};
      for (const key of all) {
        const track = byKey[key];
        if (!track || isHeld(track))
          continue;
        const keyframes2 = nativeOf(track, isScroll);
        if (!keyframes2)
          return;
        natives2[key] = keyframes2;
        const { curve } = track.options;
        if (curve && !(curves[curve]?.[1] >= keyframes2[1])) {
          curves[curve] = keyframes2;
        }
      }
      for (const key in natives2) {
        const keyframes2 = natives2[key];
        const longest = curves[byKey[key].options.curve];
        if (longest) {
          keyframes2[1] = longest[1];
          keyframes2[7] = longest[7];
        }
        if (shared) {
          if (keyframes2[2] !== shared[2] || keyframes2[3] !== shared[3] || keyframes2[4] !== shared[4]) {
            return;
          }
          isSpread || (isSpread = Math.abs(keyframes2[0] - shared[0]) > 1 || Math.abs(keyframes2[1] - shared[1]) > 1);
        }
        shared || (shared = keyframes2);
      }
      if (!shared)
        return null;
      let { 0: start, 1: length, 2: iterations, 3: direction, 4: speed } = shared;
      const list = Object.values(natives2);
      if (isSpread) {
        if (iterations !== 1 || !(speed > 0))
          return;
        start = Math.min(...list.map((keyframes2) => keyframes2[0]));
        length = Math.max(...list.map(([from, duration]) => (from - start) * speed + duration));
        let end2 = start;
        for (const [from, duration] of [...list].sort((a, b) => a[0] - b[0])) {
          if (from > end2 + 1)
            return;
          end2 = Math.max(end2, from + duration / speed);
        }
        for (const keyframes2 of list) {
          const lead = (keyframes2[0] - start) * speed;
          keyframes2[5] = keyframes2[5].map((offset) => (lead + offset * keyframes2[1]) / length);
        }
      }
      for (const keyframes2 of list) {
        for (const offset of keyframes2[5]) {
          offsets.includes(offset) || offsets.push(offset);
        }
      }
      offsets.sort(byTime);
      if (list.every((keyframes2) => keyframes2[5].length === offsets.length)) {
        const easing2 = [];
        const props2 = listsFor();
        let fits = true;
        for (let i = 0; i < offsets.length; i++) {
          const values = {};
          let ease2;
          for (const key of all) {
            const keyframes2 = natives2[key];
            const value = keyframes2 ? keyframes2[6][i] : statics[key];
            if (keyframes2 && value !== keyframes2[6][i + 1]) {
              if (ease2 && ease2 !== keyframes2[7][i])
                fits = false;
              ease2 = keyframes2[7][i];
            }
            props2[key] ? props2[key].push(value) : values[key] = value;
          }
          props2.transform?.push(toTransform(values));
          i < offsets.length - 1 && easing2.push(ease2 || "linear");
        }
        if (fits) {
          return [
            start,
            length,
            iterations,
            direction,
            speed,
            offsets,
            props2,
            easing2
          ];
        }
      }
      const canSample = iterations === 1 && !isScroll;
      const timeAt = (offset) => start + offset * length / speed;
      const indexAt = (kfOffsets, offset) => {
        const last2 = kfOffsets.length - 1;
        const index = kfOffsets.indexOf(offset);
        return index >= 0 || offset > kfOffsets[last2] ? index >= 0 ? index : last2 : kfOffsets.findIndex((o) => o > offset) - 1;
      };
      const isMovingAt = (kfValues, index) => index >= 0 && index < kfValues.length - 1 && kfValues[index] !== kfValues[index + 1];
      const eases = offsets.slice(1).map((end2, i) => {
        let ease2 = "linear";
        let found;
        let isExact = true;
        for (const key in natives2) {
          const { 5: kfOffsets, 6: kfValues, 7: kfEases } = natives2[key];
          const index = indexAt(kfOffsets, offsets[i]);
          if (!isMovingAt(kfValues, index))
            continue;
          const own = kfEases[index];
          if ((kfOffsets[index] !== offsets[i] || kfOffsets[index + 1] !== end2) && (isScroll || own !== "linear") || found && found !== own) {
            isExact = false;
          }
          ease2 = found = own;
        }
        if (isExact)
          return ease2;
      });
      let unfitLength = 0;
      eases.forEach((ease2, i) => ease2 === void 0 && (unfitLength += offsets[i + 1] - offsets[i]));
      if (unfitLength && !canSample)
        return;
      const step = Math.max(2 * sampleStep * speed / length, 2 * unfitLength / maxSamples);
      const keyframeOffsets = [];
      const easing = [];
      const props = listsFor();
      const add = (offset, i, isSample) => {
        const values = {};
        for (const key of all) {
          let value = statics[key];
          if (natives2[key]) {
            const { 5: kfOffsets, 6: kfValues } = natives2[key];
            const index = indexAt(kfOffsets, offsets[i]);
            value = kfValues[Math.max(index, 0)];
            if (isMovingAt(kfValues, index) && (isSample || kfOffsets[index] !== offset)) {
              const own = value;
              value = byKey[key].sampleAt(timeAt(offset));
              if (typeof value !== typeof own)
                return true;
            }
          }
          props[key] ? props[key].push(value) : values[key] = value;
        }
        props.transform?.push(toTransform(values));
        keyframeOffsets.push(offset);
      };
      for (let i = 0; i < offsets.length; i++) {
        if (add(offsets[i], i))
          return;
        if (i < eases.length) {
          const ease2 = eases[i];
          if (ease2 === void 0) {
            for (let o = offsets[i] + step; o < offsets[i + 1] - step / 2; o += step) {
              easing.push("linear");
              if (add(o, i, true))
                return;
            }
          }
          easing.push(ease2 || "linear");
        }
      }
      isComposed = isSpread;
      return [
        start,
        length,
        iterations,
        direction,
        speed,
        keyframeOffsets,
        props,
        easing
      ];
    };
    const composeShared = (byKey, now2) => {
      const inputs = [now2, keys + "", extras + ""];
      for (const key of keys.concat(extras)) {
        const track = byKey[key];
        if (track && !isHeld(track)) {
          const { delay, velocity, times, keyframes: keyframes2 } = track.options;
          inputs.push(track.plan, track.startTime, track.speed, delay, velocity, times + "", keyframes2.length, ...keyframes2);
        } else {
          inputs.push(statics[key]);
        }
      }
      let composed;
      if (lastComposed && isSameList(lastComposed[0], inputs)) {
        [, composed, isComposed] = lastComposed;
      } else {
        composed = compose(byKey);
        if (!composed)
          return composed;
        lastComposed || frame.postRender(() => lastComposed = void 0);
        lastComposed = [inputs, composed, isComposed];
      }
      const copy = [...composed];
      copy[6] = { ...composed[6] };
      return copy;
    };
    const sample = (byKey, now2) => {
      let end2 = Infinity;
      const times = [];
      const moving = [];
      for (const track of tracks) {
        if (track.speed < 0)
          return;
        if (isHeld(track))
          continue;
        moving.push(track);
        end2 = Math.min(end2, endTime(track));
      }
      if (!(end2 < Infinity))
        return;
      const duration = end2 - now2;
      const step = Math.max(sampleStep, duration / maxSamples);
      for (let t = now2; t < end2; t += step)
        times.push(t);
      times.push(end2);
      for (const track of moving) {
        const { startTime, speed, resolvedDuration, options } = track;
        const { delay, repeat, repeatType } = options;
        if (!repeat || repeatType !== "loop")
          continue;
        const start = startTime + delay / speed;
        const cycle = resolvedDuration / speed;
        for (let t = start + cycle * Math.ceil((now2 - start) / cycle); t < end2; t += cycle) {
          t > now2 && times.push(t, t + 0.01);
        }
      }
      times.sort(byTime);
      const at2 = (key, t) => {
        const track = byKey[key];
        return track && !isHeld(track) ? track.sampleAt(t) : statics[key];
      };
      const props = listsFor();
      for (const t of times) {
        const values = {};
        for (const key of keys)
          values[key] = at2(key, t);
        props.transform?.push(toTransform(values));
        for (const key of extras)
          props[key].push(at2(key, t));
      }
      return [
        now2,
        duration,
        1,
        "normal",
        1,
        times.map((t) => (t - now2) / duration),
        props
      ];
    };
    const animate2 = (now2) => {
      isStale = false;
      built.clear();
      for (const track of tracks) {
        built.set(track, [track.at(now2), track.speed, isHeld(track)]);
      }
      const byKey = readStatics(now2);
      isComposed = false;
      let composed = composeShared(byKey, now2);
      composed === void 0 && (composed = sample(byKey, now2));
      stop(false);
      if (composed === null) {
        commit2();
        return true;
      }
      if (!composed)
        return;
      let [start, duration, iterations, direction, speed, offsets, props, easing] = composed;
      let endDelay = 0;
      if (iterations === 1 && speed > 0) {
        const lists = Object.values(props);
        const row = (i) => lists.map((list) => list[i]) + "";
        let first = 0;
        let last2 = offsets.length - 1;
        while (first < last2 && row(first + 1) === row(first))
          first++;
        while (last2 > first && row(last2 - 1) === row(last2))
          last2--;
        if (first < last2) {
          const from = offsets[first];
          const span2 = offsets[last2] - from;
          start += from * duration / speed;
          endDelay = (1 - offsets[last2]) * duration;
          duration *= span2;
          offsets = offsets.slice(first, last2 + 1).map((offset) => (offset - from) / span2);
          for (const key in props) {
            props[key] = props[key].slice(first, last2 + 1);
          }
          easing && (easing = easing.slice(first, last2));
          const wait2 = Math.floor((start - buildAhead) / buildAhead) * buildAhead - now2;
          if (wait2 > 0) {
            tracks.forEach((track) => track.sync());
            sleep(buildAt = wait2);
            return true;
          }
        }
      }
      let keyframes2 = null;
      let hasHeld = false;
      for (const key in props) {
        const values = props[key];
        values.some((v) => v !== values[0]) ? (keyframes2 || (keyframes2 = {}))[key] = values : hasHeld = true;
      }
      hasHeld && commit2();
      if (keyframes2 && offsets.length > 2) {
        keyframes2.offset = offsets;
        easing?.some((e) => e !== "linear") && (keyframes2.easing = easing);
      }
      nativeStart = start - now2;
      nativeLength = duration * iterations + endDelay;
      const animation = create(keyframes2, {
        duration,
        iterations,
        direction,
        endDelay,
        easing: offsets.length > 2 ? "linear" : easing?.[0] || "linear",
        fill: "both"
      });
      speed !== 1 && (animation.playbackRate = speed);
      animation.startTime = time.now() + nativeStart;
      if (iterations < Infinity)
        animation.onfinish = wake;
      return true;
    };
    const buildScroll = (timeline) => {
      built.clear();
      const composed = compose(readStatics(time.now()), true);
      stop(false);
      if (!composed)
        return composed === null ? commit2() : demote(true);
      const props = composed[6];
      props.offset = composed[5];
      props.easing = composed[7];
      const animation = create(props, { duration: 1e3, fill: "both" });
      animation.timeline = timeline.timeline;
      timeline.onAttach ? timeline.onAttach(animation) : animation.play();
      scrollAnimation = animation;
      group.isScrolling = true;
      forgetLayer(group);
    };
    const end = () => {
      if (tracks.size)
        return false;
      isEnded = true;
      forgetLayer(group);
      getGroup(element) === group && transformGroups.delete(element);
      group.isJS || stop();
      return true;
    };
    const build = () => {
      const now2 = time.now();
      if (!group.isJS) {
        group.isFinishing = true;
        tracks.forEach((track) => {
          if (track.state !== "running" || track.scrollTimeline)
            return;
          const { speed } = track;
          if (!(speed > 0 ? endTime(track) <= now2 + 1 : speed < 0 && track.at(now2) <= 1)) {
            return;
          }
          track.complete();
          statics[track.name] = read(owner, track.name);
          built.has(track) || (needsBuild = true);
        });
        group.isFinishing = false;
      }
      isScheduled2 = false;
      if (isEnded)
        return;
      tracks.forEach((track) => hasEnded(track) && tracks.delete(track));
      if (end())
        return;
      let timeline = false;
      for (const track of tracks) {
        const { scrollTimeline } = track;
        if (!track.canAccelerate || timeline !== false && scrollTimeline !== timeline) {
          return demote(true);
        }
        timeline = scrollTimeline;
      }
      if (!timeline && holdTransforms(group))
        return demote(true);
      if (group.isJS) {
        group.isJS = false;
        needsBuild = true;
      }
      const shouldBuild = needsBuild;
      const churned = hasChurned;
      const endOnly = isEndOnly && native;
      needsBuild = hasChurned = isEndOnly = false;
      if (timeline)
        return buildScroll(timeline);
      isStale || (isStale = !!endOnly);
      if (!endOnly && (shouldBuild || isStale || !groupSupport.retime?.(tracks, built, native, buildAt, nativeStart, nativeLength, sleep, now2, churned))) {
        if (churned) {
          if (now2 - lastChurn < churnWindow)
            return demote();
          lastChurn = now2;
        }
        if (!animate2(now2))
          return demote(true);
      } else if (buildAt !== void 0 && !churned) {
        return;
      }
      arm(now2);
      tracks.forEach((track) => isHeld(track) && track.sync());
    };
    const arm = (now2) => {
      cancelEnd?.();
      if (!native || !isComposed)
        return;
      let next = Infinity;
      let last2 = 0;
      for (const track of tracks) {
        if (isHeld(track) || track.speed <= 0)
          continue;
        const end2 = endTime(track);
        end2 > now2 + 1 && (next = Math.min(next, end2));
        last2 = Math.max(last2, end2);
      }
      next < last2 - 1 && (cancelEnd = after(next, now2, () => {
        const wasScheduled = isScheduled2;
        schedule(false);
        isEndOnly = !wasScheduled;
      }));
    };
    const schedule = (build_, isChurn) => {
      if (isEnded)
        return;
      isEndOnly = false;
      needsBuild || (needsBuild = build_);
      hasChurned || (hasChurned = !!isChurn);
      if (!isScheduled2) {
        isScheduled2 = true;
        frameData.isProcessing ? frame.render(build, false, true) : buildSoon(build);
      }
    };
    const demote = (canReturn) => {
      if (group.isJS || isEnded)
        return;
      tracks.forEach((track) => {
        track.isAccelerated() && track.sync();
        canReturn || (track.canAccelerate = false);
      });
      group.isJS = true;
      built.clear();
      stop();
      tracks.forEach((track) => hasEnded(track) || track.parent.js?.start());
      tracks.forEach((track) => track.scrollTimeline && track.observe());
      return true;
    };
    const group = {
      tracks,
      isJS: false,
      isFinishing: false,
      schedule,
      demote,
      scrollTime(track) {
        const progress2 = !group.isJS && scrollAnimation?.effect?.getComputedTiming().progress;
        return typeof progress2 === "number" ? progress2 * track.iterationDuration * 1e3 : void 0;
      },
      /**
       * End the group now, rather than when it next builds, so the
       * element's transform is the caller's again as soon as its last
       * animation is stopped.
       */
      release(track) {
        hasEnded(track) && tracks.delete(track);
        end() || schedule(true);
      },
      /**
       * An outside write. Rebuild once, but if it keeps happening, move
       * to the main thread.
       */
      check() {
        if (group.isJS)
          return;
        for (const key in statics) {
          if (read(owner, key) !== statics[key] && !has(key)) {
            return schedule(true, true);
          }
        }
      }
    };
    transformGroups.set(element, group);
    return group;
  }

  // node_modules/motion-dom/dist/es/animation/waapi/transforms/retime.mjs
  var retime = (tracks, built, native, buildAt, nativeStart, nativeLength, sleep, now2, isSeek) => {
    let elapsed;
    let rate = 0;
    let last2;
    for (const track of tracks) {
      last2 = track;
      const state = built.get(track);
      if (!state)
        return false;
      const [builtTime, builtSpeed, wasHeld] = state;
      const trackTime = track.at(now2);
      const trackHeld = isHeld(track);
      if (wasHeld) {
        if (trackHeld && (trackTime === builtTime || !native))
          continue;
        return false;
      }
      const trackElapsed = (trackTime - builtTime) / builtSpeed;
      const trackRate = trackHeld ? 0 : track.speed / builtSpeed;
      if (elapsed === void 0) {
        elapsed = trackElapsed;
        rate = trackRate;
      } else if (Math.abs(trackElapsed - elapsed) > 1 || trackRate !== rate) {
        return false;
      }
    }
    if (buildAt !== void 0) {
      if (elapsed === void 0 || isSeek && rate)
        return false;
      sleep();
      if (rate < 0) {
        sleep(last2.at(now2) / -last2.speed + 16);
      } else if (rate) {
        const delay = (buildAt - elapsed) / rate;
        if (delay < 1)
          return false;
        sleep(delay);
      }
      return true;
    }
    if (elapsed === void 0 || !native)
      return true;
    const local = elapsed - nativeStart;
    if (local < 0 && (isSeek || nativeStart <= 0) || local >= nativeLength) {
      return false;
    }
    if (rate) {
      if (native.updatePlaybackRate && native.playState === "running" && Math.abs(Number(native.currentTime) - local) < 20) {
        native.playbackRate !== rate && native.updatePlaybackRate(rate);
      } else {
        native.playbackRate !== rate && (native.playbackRate = rate);
        native.startTime = now2 - local / rate;
      }
    } else {
      native.startTime = null;
      native.currentTime = local;
    }
    return true;
  };

  // node_modules/motion-dom/dist/es/animation/playback.mjs
  function revive(anim) {
    for (const track of anim.tracks) {
      if (track.isDone) {
        track.isDone = false;
        anim.numDone--;
        track.updateFinished();
      }
    }
  }
  function setTime(anim, ms, isSeek) {
    revive(anim);
    if (anim.state === "finished")
      anim.updateFinished();
    anim.currentTime = ms;
    const { driver, playbackSpeed } = anim;
    if (driver) {
      if (anim.startTime === null || anim.holdTime !== null || !playbackSpeed) {
        anim.holdTime = ms;
      } else {
        anim.startTime = driver.now() - ms / playbackSpeed;
      }
      driver.start(false);
    } else {
      anim.startTime = 0;
      anim.state = "paused";
      anim.holdTime = ms;
      anim.tick(ms);
    }
    natives(anim, (native, track) => {
      watch(native, track);
      native.currentTime = ms;
      anim.holdTime === null && native.play();
    });
    isSeek && regroup(anim, true);
  }
  var animationPlayback = {
    get duration() {
      this.numPending && flushKeyframeResolvers();
      return millisecondsToSeconds(this.calculatedDuration);
    },
    get iterationDuration() {
      this.numPending && flushKeyframeResolvers();
      let max = 0;
      for (const { calculatedDuration, options } of this.tracks) {
        max = Math.max(max, calculatedDuration + (options.delay || 0));
      }
      return millisecondsToSeconds(max);
    },
    play() {
      if (this.isStopped)
        return;
      if (this.state === "finished")
        revive(this);
      this.isCancelled = false;
      run(this);
      natives(this, (native, track) => {
        watch(native, track);
        native.play();
      });
      regroup(this, false, true);
    },
    pause() {
      hold(this);
      natives(this, (native) => syncNative(this, native));
      regroup(this);
    },
    complete() {
      if (this.state !== "running") {
        this.play();
      }
      this.state = "finished";
      this.holdTime = null;
      this.js?.start();
      natives(this, (native) => native.finish());
    },
    cancel() {
      this.isCancelling = this.isCancelled = true;
      this.holdTime = null;
      this.startTime = 0;
      this.tick(0);
      teardown(this);
      fire(this, "onCancel");
      endValues(this);
      this.isCancelling = false;
      natives(this, (native) => {
        watch(native);
        native.cancel();
      }, true);
      leaveGroups(this);
    },
    get time() {
      this.isOffloaded && this.tick(time.now());
      return millisecondsToSeconds(this.currentTime);
    },
    set time(newTime) {
      setTime(this, secondsToMilliseconds(newTime), true);
    },
    get speed() {
      return this.playbackSpeed;
    },
    set speed(newSpeed) {
      const hasChanged = this.playbackSpeed !== newSpeed && this.driver;
      if (hasChanged)
        this.updateTime(time.now());
      this.playbackSpeed = newSpeed;
      if (hasChanged)
        setTime(this, this.currentTime);
      natives(this, (native) => native.playbackRate = newSpeed);
      regroup(this);
    },
    /**
     * Follow a timeline. The work is done by what `timelineSupport` holds,
     * which the code that makes animations to attach sets, so that
     * animations that are never attached don't carry it.
     */
    attachTimeline(timeline) {
      return timelineSupport.attach(this, timeline);
    },
    follow(timeline) {
      this.unfollow || (this.unfollow = (this.driver?.stop(), timeline.observe(this)));
    }
  };
  var trackPlayback = {
    observe() {
      const timeline = this.scrollTimeline;
      this.scrollTimeline = void 0;
      this.canAccelerate = false;
      timeline && this.parent.follow(timeline);
    },
    get duration() {
      this.isReady || flushKeyframeResolvers();
      return millisecondsToSeconds(this.calculatedDuration);
    },
    get iterationDuration() {
      return this.duration + millisecondsToSeconds(this.options.delay || 0);
    },
    get time() {
      return this.parent.time;
    },
    set time(newTime) {
      this.parent.time = newTime;
    },
    play() {
      this.parent.play();
    },
    pause() {
      this.parent.pause();
    },
    cancel() {
      this.parent.cancel();
    },
    attachTimeline(timeline) {
      return this.parent.attachTimeline(timeline);
    }
  };
  var install = (target, controls) => {
    const descriptors = Object.getOwnPropertyDescriptors(controls);
    for (const key in descriptors)
      descriptors[key].enumerable = false;
    Object.defineProperties(target, descriptors);
  };
  var isSupported;
  var supportPlayback = () => {
    if (isSupported)
      return;
    isSupported = true;
    install(MultiValueAnimation.prototype, animationPlayback);
    install(ValueTrack.prototype, trackPlayback);
    groupSupport.retime = retime;
  };

  // node_modules/motion-dom/dist/es/animation/waapi/easing/map-easing.mjs
  function mapEasingToNativeEasing(easing, duration) {
    if (!easing) {
      return void 0;
    } else if (typeof easing === "function") {
      return supportsLinearEasing() ? generateLinearEasing(easing, duration) : "ease-out";
    } else if (isBezierDefinition(easing)) {
      return cubicBezierAsString(easing);
    } else if (Array.isArray(easing)) {
      return easing.map((segmentEasing) => mapEasingToNativeEasing(segmentEasing, duration) || supportedWaapiEasing.easeOut);
    } else {
      return supportedWaapiEasing[easing];
    }
  }

  // node_modules/motion-dom/dist/es/animation/generators/utils/is-generator.mjs
  function isGenerator(type) {
    return typeof type === "function" && "applyToOptions" in type;
  }

  // node_modules/motion-dom/dist/es/value/index.mjs
  var MAX_VELOCITY_DELTA = 30;
  var isFloat = (value) => {
    return !isNaN(parseFloat(value));
  };
  var collectMotionValues = {
    current: void 0
  };
  var MotionValue = class {
    /**
     * @param init - The initiating value
     * @param config - Optional configuration options
     *
     * -  `transformer`: A function to transform incoming values with.
     */
    constructor(init, options = {}) {
      this.canTrackVelocity = null;
      this.hasAnimated = false;
      this.setCurrent(init);
      this.owner = options.owner;
    }
    setCurrent(current) {
      this.current = current;
      this.updatedAt = time.now();
      if (this.canTrackVelocity === null && current !== void 0) {
        this.canTrackVelocity = isFloat(this.current);
      }
    }
    setPrevFrameValue(prevFrameValue = this.current) {
      this.prevFrameValue = prevFrameValue;
      this.prevUpdatedAt = this.updatedAt;
    }
    /**
     * Adds a function that will be notified when the `MotionValue` is updated.
     *
     * It returns a function that, when called, will cancel the subscription.
     *
     * When calling `onChange` inside a React component, it should be wrapped with the
     * `useEffect` hook. As it returns an unsubscribe function, this should be returned
     * from the `useEffect` function to ensure you don't add duplicate subscribers..
     *
     * ```jsx
     * export const MyComponent = () => {
     *   const x = useMotionValue(0)
     *   const y = useMotionValue(0)
     *   const opacity = useMotionValue(1)
     *
     *   useEffect(() => {
     *     function updateOpacity() {
     *       const maxXY = Math.max(x.get(), y.get())
     *       const newOpacity = transform(maxXY, [0, 100], [1, 0])
     *       opacity.set(newOpacity)
     *     }
     *
     *     const unsubscribeX = x.on("change", updateOpacity)
     *     const unsubscribeY = y.on("change", updateOpacity)
     *
     *     return () => {
     *       unsubscribeX()
     *       unsubscribeY()
     *     }
     *   }, [])
     *
     *   return <motion.div style={{ x }} />
     * }
     * ```
     *
     * @param subscriber - A function that receives the latest value.
     * @returns A function that, when called, will cancel this subscription.
     *
     * @deprecated
     */
    onChange(subscription) {
      if (true) {
        warnOnce(false, `value.onChange(callback) is deprecated. Switch to value.on("change", callback).`);
      }
      return this.on("change", subscription);
    }
    on(eventName, callback) {
      var _a;
      if (eventName === "change") {
        this.addChangeSubscriber(callback);
        return () => this.removeChangeSubscriber(callback);
      }
      return ((_a = this.events || (this.events = {}))[eventName] || (_a[eventName] = new SubscriptionManager())).add(callback);
    }
    /**
     * on("change"), without making a function to unsubscribe, for
     * subscribers that unsubscribe with removeChangeSubscriber().
     */
    addChangeSubscriber(callback) {
      var _a;
      const events = this.events;
      if (!events?.change && !this.changeSubscriber) {
        this.changeSubscriber = callback;
      } else {
        const change = (_a = this.events || (this.events = {})).change || (_a.change = new SubscriptionManager());
        if (this.changeSubscriber) {
          change.add(this.changeSubscriber);
          this.changeSubscriber = void 0;
        }
        change.add(callback);
      }
    }
    removeChangeSubscriber(callback) {
      if (this.changeSubscriber === callback) {
        this.changeSubscriber = void 0;
      } else {
        this.events?.change?.remove(callback);
      }
      this.stopIfUnobserved();
    }
    /**
     * If we have no more change listeners by the start
     * of the next frame, stop active animations.
     */
    stopIfUnobserved() {
      frame.read(() => {
        if (!this.changeSubscriber && !this.events?.change?.getSize()) {
          this.stop();
        }
      });
    }
    clearListeners() {
      this.changeSubscriber = void 0;
      for (const eventManagers in this.events) {
        this.events[eventManagers].clear();
      }
    }
    /**
     * Attaches a passive effect to the `MotionValue`.
     */
    attach(passiveEffect, stopPassiveEffect) {
      this.passiveEffect = passiveEffect;
      this.stopPassiveEffect = stopPassiveEffect;
    }
    /**
     * Sets the state of the `MotionValue`.
     *
     * @remarks
     *
     * ```jsx
     * const x = useMotionValue(0)
     * x.set(10)
     * ```
     *
     * @param latest - Latest value to set.
     * @param render - Whether to notify render subscribers. Defaults to `true`
     *
     * @public
     */
    set(v) {
      this.passiveEffect ? this.passiveEffect(v, this.boundUpdateAndNotify || (this.boundUpdateAndNotify = (v2) => this.updateAndNotify(v2))) : this.updateAndNotify(v);
    }
    setWithVelocity(prev, current, delta) {
      this.set(current);
      this.prev = void 0;
      this.prevFrameValue = prev;
      this.prevUpdatedAt = this.updatedAt - delta;
    }
    /**
     * Set the state of the `MotionValue`, stopping any active animations,
     * effects, and resets velocity to `0`.
     */
    jump(v, endAnimation = true) {
      if (endAnimation) {
        this.updatedAt = time.now();
        this.stop();
      }
      this.updateAndNotify(v);
      this.prev = v;
      this.prevUpdatedAt = this.prevFrameValue = void 0;
      this.stopPassiveEffect?.();
    }
    dirty() {
      const { current, changeSubscriber } = this;
      if (changeSubscriber) {
        changeSubscriber(current);
      } else {
        this.events?.change?.notify(current);
      }
    }
    addDependent(dependent) {
      (this.dependents || (this.dependents = /* @__PURE__ */ new Set())).add(dependent);
    }
    removeDependent(dependent) {
      this.dependents?.delete(dependent);
    }
    updateAndNotify(v) {
      const currentTime = time.now();
      const prev = this.prev = this.current;
      if (this.updatedAt !== currentTime) {
        this.prevFrameValue = prev;
        this.prevUpdatedAt = this.updatedAt;
      }
      this.current = v;
      this.updatedAt = currentTime;
      if (this.canTrackVelocity === null && v !== void 0) {
        this.canTrackVelocity = isFloat(v);
      }
      if (v !== prev) {
        this.dirty();
        if (this.dependents) {
          for (const dependent of this.dependents) {
            dependent.dirty();
          }
        }
      }
    }
    /**
     * Returns the latest state of `MotionValue`
     *
     * @returns - The latest state of `MotionValue`
     *
     * @public
     */
    get() {
      collectMotionValues.current?.push(this);
      const sampled = this.animation?.liveValue?.();
      return sampled === void 0 ? this.current : sampled;
    }
    /**
     * The value as last set. Unlike get(), this doesn't read an animation
     * running on the compositor, which renders the value itself.
     */
    getCurrent() {
      return this.current;
    }
    /**
     * @public
     */
    getPrevious() {
      return this.prev;
    }
    /**
     * Returns the latest velocity of `MotionValue`
     *
     * @returns - The latest velocity of `MotionValue`. Returns `0` if the state is non-numerical.
     *
     * @public
     */
    getVelocity() {
      const currentTime = time.now();
      if (!this.canTrackVelocity || this.prevFrameValue === void 0 || currentTime - this.updatedAt > MAX_VELOCITY_DELTA) {
        return 0;
      }
      const delta = Math.min(this.updatedAt - this.prevUpdatedAt, MAX_VELOCITY_DELTA);
      const { current, prevFrameValue } = this;
      return velocityPerSecond(typeof current === "number" && typeof prevFrameValue === "number" ? current - prevFrameValue : parseFloat(current) - parseFloat(prevFrameValue), delta);
    }
    /**
     * Registers a new animation to control this `MotionValue`. Only one
     * animation can drive a `MotionValue` at one time.
     *
     * ```jsx
     * value.start()
     * ```
     *
     * @param animation - A function that starts the provided animation
     */
    start(startAnimation) {
      return new Promise((resolve2) => this.run(startAnimation, resolve2));
    }
    /**
     * As start(), without making a promise, for animations started
     * internally, which complete through their own controls.
     */
    run(startAnimation, onComplete) {
      this.stop();
      this.hasAnimated = true;
      let isComplete = false;
      let animation;
      animation = startAnimation(() => {
        isComplete = true;
        this.events?.animationComplete?.notify();
        if (this.animation === animation)
          this.animation = void 0;
        onComplete?.();
      });
      if (!isComplete)
        this.animation = animation;
      this.events?.animationStart?.notify();
    }
    /**
     * Stop the currently active animation.
     *
     * @public
     */
    stop() {
      if (this.animation) {
        this.animation.stop();
        this.events?.animationCancel?.notify();
      }
      this.animation = void 0;
    }
    /**
     * Returns `true` if this value is currently animating.
     *
     * @public
     */
    isAnimating() {
      return !!this.animation;
    }
    /**
     * Destroy and clean up subscribers to this `MotionValue`.
     *
     * The `MotionValue` hooks like `useMotionValue` and `useTransform` automatically
     * handle the lifecycle of the returned `MotionValue`, so this method is only necessary if you've manually
     * created a `MotionValue` via the `motionValue` function.
     *
     * @public
     */
    destroy() {
      this.dependents?.clear();
      this.events?.destroy?.notify();
      this.clearListeners();
      this.stop();
      this.stopPassiveEffect?.();
    }
  };
  function motionValue(init, options) {
    return new MotionValue(init, options);
  }

  // node_modules/motion-dom/dist/es/animation/utils/is-animatable.mjs
  var isAnimatable = (value, name) => {
    if (name === "zIndex")
      return false;
    if (typeof value === "number" || Array.isArray(value))
      return true;
    if (typeof value === "string" && // It's animatable if we have a string
    (complex.test(value) || value === "0") && // And it contains numbers and/or colors
    !value.startsWith("url(")) {
      return true;
    }
    return false;
  };

  // node_modules/motion-dom/dist/es/animation/utils/can-animate.mjs
  function hasKeyframesChanged(keyframes2) {
    const current = keyframes2[0];
    if (keyframes2.length === 1)
      return true;
    for (let i = 0; i < keyframes2.length; i++) {
      if (keyframes2[i] !== current)
        return true;
    }
  }
  function canAnimate(keyframes2, name, type, velocity) {
    const originKeyframe = keyframes2[0];
    if (originKeyframe === null) {
      return false;
    }
    if (name === "display" || name === "visibility")
      return true;
    const targetKeyframe = keyframes2[keyframes2.length - 1];
    const isOriginAnimatable = isAnimatable(originKeyframe, name);
    const isTargetAnimatable = isAnimatable(targetKeyframe, name);
    if (!isOriginAnimatable || !isTargetAnimatable) {
      isOriginAnimatable !== isTargetAnimatable && true && warning(false, `You are trying to animate ${name} from "${originKeyframe}" to "${targetKeyframe}". "${isOriginAnimatable ? targetKeyframe : originKeyframe}" is not an animatable value.`, "value-not-animatable");
      return false;
    }
    return hasKeyframesChanged(keyframes2) || (type === "spring" || isGenerator(type)) && velocity;
  }

  // node_modules/motion-dom/dist/es/animation/utils/default-transitions.mjs
  var underDampedSpring = {
    type: "spring",
    stiffness: 500,
    damping: 25,
    restSpeed: 10
  };
  var criticallyDampedSpring = (target) => ({
    type: "spring",
    stiffness: 550,
    damping: target === 0 ? 2 * Math.sqrt(550) : 30,
    restSpeed: 10
  });
  var keyframesTransition = {
    type: "keyframes",
    duration: 0.8
  };
  var ease = {
    type: "keyframes",
    ease: [0.25, 0.1, 0.35, 1],
    duration: 0.3
  };
  var getDefaultTransition = (valueKey, { keyframes: keyframes2 }) => {
    if (keyframes2.length > 2) {
      return keyframesTransition;
    } else if (transformProps.has(valueKey)) {
      return valueKey.startsWith("scale") ? criticallyDampedSpring(keyframes2[1]) : underDampedSpring;
    }
    return ease;
  };

  // node_modules/motion-dom/dist/es/animation/utils/resolve-transition.mjs
  function resolveTransition(transition, parentTransition) {
    if (transition?.inherit && parentTransition) {
      const { inherit: _, ...rest } = transition;
      return { ...parentTransition, ...rest };
    }
    return transition;
  }

  // node_modules/motion-dom/dist/es/animation/utils/get-value-transition.mjs
  function getValueTransition(transition, key) {
    const valueTransition = transition?.[key] ?? transition?.["default"] ?? transition;
    if (valueTransition !== transition) {
      return resolveTransition(valueTransition, transition);
    }
    return valueTransition;
  }

  // node_modules/motion-dom/dist/es/animation/utils/is-transition-defined.mjs
  var orchestrationKeys = /* @__PURE__ */ new Set([
    "when",
    "delay",
    "delayChildren",
    "staggerChildren",
    "staggerDirection",
    "repeat",
    "repeatType",
    "repeatDelay",
    "from",
    "elapsed",
    "out",
    "mixer"
  ]);
  function isTransitionDefined(transition) {
    for (const key in transition) {
      if (!orchestrationKeys.has(key))
        return true;
    }
    return false;
  }

  // node_modules/motion-dom/dist/es/animation/utils/make-animation-instant.mjs
  function makeAnimationInstant(options) {
    options.duration = 0;
    options.type = "keyframes";
  }

  // node_modules/motion-dom/dist/es/animation/utils/resolved-options.mjs
  function fillAnimationDefaults(options) {
    options.autoplay ?? (options.autoplay = true);
    options.delay ?? (options.delay = 0);
    options.type ?? (options.type = "keyframes");
    options.repeat ?? (options.repeat = 0);
    options.repeatDelay ?? (options.repeatDelay = 0);
    options.repeatType ?? (options.repeatType = "loop");
  }

  // node_modules/motion-dom/dist/es/animation/animate/multi-value.mjs
  function isSameTransition(a, b) {
    if (a === b)
      return true;
    let n = 0;
    for (const key in a) {
      if (key !== "delay" && key !== "times" && !isSame(a[key], b[key])) {
        return false;
      }
      n++;
    }
    for (const _ in b)
      n--;
    return n === 0;
  }
  var isSame = (a, b) => a === b || Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((v, i) => v === b[i]);
  function makePlan(name, transition, keyframes2, element) {
    const base = {
      ease: "easeOut",
      ...transition,
      name,
      element,
      hasOnUpdate: !!transition.onUpdate
    };
    base.onUpdate = base.onComplete = base.velocity = void 0;
    if (!isTransitionDefined(transition)) {
      Object.assign(base, getDefaultTransition(name, { keyframes: keyframes2 }));
    }
    base.duration && (base.duration = secondsToMilliseconds(base.duration));
    base.repeatDelay && (base.repeatDelay = secondsToMilliseconds(base.repeatDelay));
    const isInstant = base.type === false || base.duration === 0 && !base.repeatDelay;
    const isSkipped = Boolean(MotionGlobalConfig.instantAnimations || MotionGlobalConfig.skipAnimations || element?.shouldSkipAnimations || transition.skipAnimations);
    (isInstant || isSkipped) && makeAnimationInstant(base);
    base.allowFlatten = !transition.type && !transition.ease;
    fillAnimationDefaults(base);
    return {
      transition,
      base,
      isInstant,
      isSkipped,
      isLong: keyframes2.length > 2,
      target: keyframes2[1]
    };
  }
  function planEase(plan) {
    if (!("ease" in plan)) {
      const { ease: ease2 } = plan.base;
      plan.ease = isEasingArray(ease2) ? ease2 : easingDefinitionToFunction(ease2);
    }
    return plan.ease;
  }
  function getPlan(ref, name, transition, keyframes2, element) {
    const plans = ref.plans || (ref.plans = {});
    let plan = plans[name];
    if (!plan || !isSameTransition(plan.transition, transition) || plan.isLong !== keyframes2.length > 2 || plan.target !== keyframes2[1] && (plan.target === 0 || keyframes2[1] === 0) || plan.base.element?.shouldSkipAnimations !== element?.shouldSkipAnimations) {
      plan = plans[name] = makePlan(name, transition, keyframes2, element);
    }
    return plan;
  }
  function waapiTiming(options, ease2) {
    const { type, repeat = 0, repeatType, pseudoElement } = options;
    let { duration = 300 } = options;
    if (isGenerator(type)) {
      if (supportsLinearEasing()) {
        ({ duration, ease: ease2 } = type.applyToOptions({ ...options }));
      }
    } else if (type !== keyframes) {
      return false;
    }
    const easing = mapEasingToNativeEasing(ease2 === "anticipate" || ease2 === "backInOut" || ease2 === "circInOut" ? easingDefinitionToFunction(ease2) : ease2, duration);
    const isArray = Array.isArray(easing);
    return [
      {
        duration,
        easing: isArray ? "linear" : easing,
        fill: "both",
        iterations: repeat + 1,
        direction: repeatType === "reverse" ? "alternate" : "normal",
        pseudoElement
      },
      isArray ? easing : void 0
    ];
  }
  function resolveNow(target, value) {
    const keyframes2 = [...target];
    if (keyframes2[0] === null) {
      const current = value.get();
      keyframes2[0] = current ?? keyframes2[keyframes2.length - 1];
      current === void 0 && value.set(keyframes2[0]);
    }
    fillWildcards(keyframes2);
    return keyframes2;
  }
  function shareSpring(options, springs) {
    const { keyframes: keyframes$1 } = options;
    const distance = Math.abs(parseFloat(keyframes$1[1]) - parseFloat(keyframes$1[0])) || 100;
    const curve = [
      options.stiffness,
      options.damping,
      options.mass,
      options.duration,
      options.bounce,
      options.visualDuration,
      options.restDelta,
      options.restSpeed
    ] + "";
    const id = curve + distance;
    if (!springs[id]) {
      const easing = createGeneratorEasing(options, distance, spring);
      springs[id] = {
        ease: easing.ease,
        duration: secondsToMilliseconds(easing.duration),
        type: keyframes,
        curve
      };
    }
    Object.assign(options, springs[id]);
  }
  function resolve(track, parent, value, element, springs) {
    const { options } = track;
    const onResolved = (keyframes$1, finalKeyframe) => {
      const { name, type, velocity, delay } = options;
      const canAnimateValue = canAnimate(keyframes$1, name, type, velocity);
      if (!canAnimateValue) {
        if (MotionGlobalConfig.instantAnimations || !delay) {
          track.update(getFinalKeyframe(keyframes$1, options, finalKeyframe));
        }
        keyframes$1[0] = keyframes$1[keyframes$1.length - 1];
        makeAnimationInstant(options);
        options.repeat = 0;
      }
      options.finalKeyframe = finalKeyframe;
      options.keyframes = keyframes$1;
      springs && canAnimateValue && shareSpring(options, springs);
      if (canAnimateValue && !track.composition && supportsBrowserAnimation(options)) {
        replaceTransitionType(options, keyframes);
        const { plan } = track;
        const timing = options.type === keyframes ? plan.waapi ?? (plan.waapi = waapiTiming(options, plan.base.ease)) : waapiTiming(options, plan.base.ease);
        if (track.isStopped || parent.isStopped)
          return;
        if (timing) {
          try {
            return parent.pool(track, value.owner.current, timing);
          } catch {
          }
        }
      }
      track.init();
    };
    const KeyframeResolver$1 = element && (element.KeyframeResolver || KeyframeResolver);
    if (KeyframeResolver$1) {
      const resolver = new KeyframeResolver$1(options.keyframes, onResolved, options.name, value, element);
      track.resolver = resolver;
      resolver.scheduleResolve();
    } else {
      onResolved(resolveNow(options.keyframes, value));
    }
  }
  var startValueAnimation = (shared, name, value, target, transition = {}, getComposition, element, composes, isHandoff) => (onComplete) => {
    const ref = shared || {};
    const valueTransition = getValueTransition(transition, name) || {};
    const keyframes2 = Array.isArray(target) ? target : [null, target];
    const plan = getPlan(ref, name, valueTransition, keyframes2, element);
    const { base } = plan;
    const delay = plan.isSkipped ? 0 : -((transition.elapsed || 0) - secondsToMilliseconds(valueTransition.delay || transition.delay || 0));
    if (base.from !== void 0)
      keyframes2[0] = base.from;
    if ((plan.isSkipped || plan.isInstant && !delay) && !isHandoff && value.get() !== void 0) {
      const finalKeyframe = getFinalKeyframe(keyframes2, valueTransition);
      if (finalKeyframe !== void 0) {
        frame.update(() => {
          value.set(finalKeyframe);
          valueTransition.onUpdate?.(finalKeyframe);
          onComplete();
          valueTransition.onComplete?.();
        });
        return;
      }
    }
    const velocity = "velocity" in valueTransition ? valueTransition.velocity : value.getVelocity();
    const composition2 = getComposition?.(name, value, composes);
    isInspected() && supportPlayback();
    const parent = ref.animation || (ref.animation = new MultiValueAnimation(base.driver));
    const parentOptions = parent.options;
    if (base.autoplay === false)
      parentOptions.autoplay = false;
    parentOptions.startTime ?? (parentOptions.startTime = base.startTime);
    const resolveElement = isHandoff || base.isSync ? void 0 : element;
    const options = {
      ...base,
      element: resolveElement,
      ease: composition2 ? base.ease : planEase(plan),
      keyframes: keyframes2,
      times: valueTransition.times,
      delay,
      velocity,
      motionValue: value
    };
    const { type } = options;
    const springs = composition2 && (type === "spring" || type === spring) && !velocity && (ref.springs || (ref.springs = {}));
    const track = parent.add(options, value, plan, onComplete);
    track.composition = composition2;
    resolve(track, parent, value, resolveElement, springs);
    shared || parent.start();
    return track;
  };

  // node_modules/motion-dom/dist/es/animation/utils/css-variables-conversion.mjs
  var splitCSSVariableRegex = (
    // eslint-disable-next-line redos-detector/no-unsafe-regex -- false positive, as it can match a lot of words
    /^var\(--(?:([\w-]+)|([\w-]+), ?([a-zA-Z\d ()%#.,-]+))\)/u
  );
  function parseCSSVariable(current) {
    const match = splitCSSVariableRegex.exec(current);
    if (!match)
      return [,];
    const [, token1, token2, fallback] = match;
    return [`--${token1 ?? token2}`, fallback];
  }
  var maxDepth = 4;
  function getVariableValue(current, element, depth = 1) {
    invariant(depth <= maxDepth, `Max CSS variable fallback depth detected in property "${current}". This may indicate a circular fallback dependency.`, "max-css-var-depth");
    const [token, fallback] = parseCSSVariable(current);
    if (!token)
      return;
    const resolved = window.getComputedStyle(element).getPropertyValue(token);
    if (resolved) {
      const trimmed = resolved.trim();
      return isNumericalString(trimmed) ? parseFloat(trimmed) : trimmed;
    }
    return isCSSVariableToken(fallback) ? getVariableValue(fallback, element, depth + 1) : fallback;
  }

  // node_modules/motion-dom/dist/es/render/utils/keys-position.mjs
  var positionalKeys = /* @__PURE__ */ (() => /* @__PURE__ */ new Set([
    "width",
    "height",
    "top",
    "left",
    "right",
    "bottom",
    ...transformPropOrder
  ]))();

  // node_modules/motion-dom/dist/es/value/utils/is-motion-value.mjs
  var isMotionValue = (value) => Boolean(value && value.getVelocity);

  // node_modules/motion-dom/dist/es/value/types/auto.mjs
  var auto = {
    test: (v) => v === "auto",
    parse: (v) => v
  };

  // node_modules/motion-dom/dist/es/value/types/test.mjs
  var testValueType = (v) => (type) => type.test(v);

  // node_modules/motion-dom/dist/es/value/types/dimensions.mjs
  var dimensionValueTypes = [number, px, percent, degrees, vw, vh, auto];
  var findDimensionValueType = (v) => dimensionValueTypes.find(testValueType(v));

  // node_modules/motion-dom/dist/es/animation/keyframes/utils/is-none.mjs
  function isNone(value) {
    if (typeof value === "number") {
      return value === 0;
    } else if (value !== null) {
      return value === "none" || value === "0" || isZeroValueString(value);
    } else {
      return true;
    }
  }

  // node_modules/motion-dom/dist/es/animation/keyframes/utils/make-none-animatable.mjs
  var invalidTemplates = /* @__PURE__ */ new Set(["auto", "none", "0"]);
  function makeNoneKeyframesAnimatable(unresolvedKeyframes, noneKeyframeIndexes, name) {
    let i = 0;
    let animatableTemplate = void 0;
    while (i < unresolvedKeyframes.length && !animatableTemplate) {
      const keyframe = unresolvedKeyframes[i];
      if (typeof keyframe === "string" && !invalidTemplates.has(keyframe) && hasComplexValues(keyframe)) {
        animatableTemplate = unresolvedKeyframes[i];
      }
      i++;
    }
    if (animatableTemplate && name) {
      for (const noneIndex of noneKeyframeIndexes) {
        if (unresolvedKeyframes[noneIndex] === animatableTemplate)
          continue;
        unresolvedKeyframes[noneIndex] = getAnimatableNone2(name, animatableTemplate);
      }
    }
  }

  // node_modules/motion-dom/dist/es/animation/keyframes/DOMKeyframesResolver.mjs
  var DOMKeyframesResolver = class extends KeyframeResolver {
    /**
     * Passes isAsync to the base constructor rather than setting it as a
     * class field, which would compile to a constructor that spreads
     * `arguments` into super(). That spread is slow in the interpreter,
     * and animate() constructs one resolver per value.
     */
    constructor(unresolvedKeyframes, onComplete, name, motionValue2, element) {
      super(unresolvedKeyframes, onComplete, name, motionValue2, element, true);
    }
    /**
     * Keyframes that don't need reading from the DOM, or measuring,
     * resolve straight away rather than in the frame loop's batched read.
     */
    scheduleResolve() {
      if (this.canReadNow()) {
        this.readKeyframes();
        if (!this.needsMeasurement)
          return this.complete();
      }
      super.scheduleResolve();
    }
    canReadNow() {
      const { unresolvedKeyframes, element, motionValue: motionValue2 } = this;
      const origin = unresolvedKeyframes[0] ?? motionValue2?.get();
      if (!element?.current || origin === void 0)
        return false;
      for (let i = 0; i < unresolvedKeyframes.length; i++) {
        if (containsCSSVariable(i ? unresolvedKeyframes[i] : origin)) {
          return false;
        }
      }
      return true;
    }
    readKeyframes() {
      const { unresolvedKeyframes, element, name } = this;
      if (!element?.current)
        return;
      super.readKeyframes();
      for (let i = 0; i < unresolvedKeyframes.length; i++) {
        let keyframe = unresolvedKeyframes[i];
        if (typeof keyframe === "string") {
          keyframe = keyframe.trim();
          if (isCSSVariableToken(keyframe)) {
            const resolved = getVariableValue(keyframe, element.current);
            if (resolved !== void 0) {
              unresolvedKeyframes[i] = resolved;
            }
            if (i === unresolvedKeyframes.length - 1) {
              this.finalKeyframe = keyframe;
            }
          }
        }
      }
      this.resolveNoneKeyframes();
      if (!positionalKeys.has(name) || unresolvedKeyframes.length !== 2) {
        return;
      }
      const [origin, target] = unresolvedKeyframes;
      if (typeof origin === "number" && typeof target === "number")
        return;
      const originType = findDimensionValueType(origin);
      const targetType = findDimensionValueType(target);
      const originHasVar = containsCSSVariable(origin);
      const targetHasVar = containsCSSVariable(target);
      if (originHasVar !== targetHasVar && positionalValues[name]) {
        this.needsMeasurement = true;
        return;
      }
      if (originType === targetType)
        return;
      if (isNumOrPxType(originType) && isNumOrPxType(targetType)) {
        for (let i = 0; i < unresolvedKeyframes.length; i++) {
          const value = unresolvedKeyframes[i];
          if (typeof value === "string") {
            unresolvedKeyframes[i] = parseFloat(value);
          }
        }
      } else if (positionalValues[name]) {
        this.needsMeasurement = true;
      }
    }
    resolveNoneKeyframes() {
      const { unresolvedKeyframes, name } = this;
      const noneKeyframeIndexes = [];
      for (let i = 0; i < unresolvedKeyframes.length; i++) {
        if (unresolvedKeyframes[i] === null || isNone(unresolvedKeyframes[i])) {
          noneKeyframeIndexes.push(i);
        }
      }
      if (noneKeyframeIndexes.length) {
        makeNoneKeyframesAnimatable(unresolvedKeyframes, noneKeyframeIndexes, name);
      }
    }
    measure() {
      const { element, name } = this;
      return positionalValues[name](window.getComputedStyle(element.current), () => element.measureViewportBox());
    }
    measureInitialState() {
      const { element, unresolvedKeyframes, name } = this;
      if (!element?.current)
        return;
      if (name === "height")
        this.suspendedScrollY = window.pageYOffset;
      this.measuredOrigin = this.measure();
      unresolvedKeyframes[0] = this.measuredOrigin;
      const measureKeyframe = unresolvedKeyframes[unresolvedKeyframes.length - 1];
      if (measureKeyframe !== void 0) {
        this.motionValue?.jump(measureKeyframe, false);
      }
    }
    measureEndState() {
      const { element, unresolvedKeyframes } = this;
      if (!element?.current)
        return;
      this.motionValue?.jump(this.measuredOrigin, false);
      const finalKeyframeIndex = unresolvedKeyframes.length - 1;
      const finalKeyframe = unresolvedKeyframes[finalKeyframeIndex];
      unresolvedKeyframes[finalKeyframeIndex] = this.measure();
      if (finalKeyframe !== null && this.finalKeyframe === void 0) {
        this.finalKeyframe = finalKeyframe;
      }
      this.resolveNoneKeyframes();
    }
  };

  // node_modules/motion-dom/dist/es/animation/keyframes/offsets/fill.mjs
  function fillOffset(offset, remaining) {
    const min = offset[offset.length - 1];
    for (let i = 1; i <= remaining; i++) {
      const offsetProgress = progress(0, remaining, i);
      offset.push(mixNumber(min, 1, offsetProgress));
    }
  }

  // node_modules/motion-dom/dist/es/animation/animate/effects.mjs
  var effects = [];
  function addEffect(effect) {
    invariant(typeof effect.test === "function" && typeof effect.read === "function", "Effects passed to animate.addEffect() need test() and read().", "effect-missing-test");
    removeEffect(effect);
    effects.unshift(effect);
  }
  function removeEffect(effect) {
    removeItem(effects, effect);
  }
  function findEffect(subject) {
    return effects.find((effect) => effect.test(subject));
  }
  function animateValues(getValue, keyframes2, transition = {}, element, animationRef) {
    supportPlayback();
    const animations = [];
    const { velocity, path } = transition;
    const ref = animationRef || {};
    const reduceMotion = transition.reduceMotion ?? element?.shouldReduceMotion;
    if (path?.animateValues && element) {
      keyframes2 = { ...keyframes2 };
      path.animateValues(getValue, keyframes2, transition, 0, animations);
    }
    let composes = false;
    const isHTML = element?.current instanceof HTMLElement;
    if (isHTML) {
      for (const key in keyframes2)
        composes || (composes = transformProps.has(key));
    }
    for (const key in keyframes2) {
      if (key === "transition" || key === "transitionEnd")
        continue;
      const target = keyframes2[key];
      if (target === void 0)
        continue;
      const value = getValue(key);
      const current = value.get();
      if (current !== void 0 && !value.isAnimating() && !Array.isArray(target) && target === current && !velocity) {
        frame.update(() => value.set(target));
        continue;
      }
      value.run(startValueAnimation(ref, key, value, target, reduceMotion && positionalKeys.has(key) ? { type: false } : transition, getTransformComposition, element, composes));
      value.animation && animations.push(value.animation);
      isHTML && !(transformProps.has(key) || acceleratedValues.has(key) || key.startsWith("origin") || key.startsWith("transition")) && markRepaint(element.current, value);
    }
    animationRef || ref.animation?.start();
    const { transitionEnd } = keyframes2;
    if (transitionEnd) {
      const applyTransitionEnd = () => frame.update(() => {
        for (const key in transitionEnd) {
          getValue(key).set(transitionEnd[key]);
        }
      });
      animations.length ? Promise.all(animations).then(applyTransitionEnd) : applyTransitionEnd();
    }
    return animations;
  }
  function animateNode(node, keyframes2, transition, element, animationRef) {
    return animateValues((key) => {
      let value = node.getValue(key);
      if (!value) {
        const target = keyframes2[key];
        const initial = firstKeyframe(target) ?? node.readValue(key, target);
        invariant(initial !== void 0, `"${key}" can't be read from the animated subject. Provide [from, to] keyframes.`, "effect-unreadable-value");
        value = node.getValue(key, initial);
      }
      return value;
    }, keyframes2, transition, element, animationRef);
  }
  var animateEffectSubject = (effect, subject, keyframes2, transition, element, animationRef) => animateNode(effect.node(subject), keyframes2, transition, element, animationRef);
  function firstKeyframe(target) {
    const first = Array.isArray(target) ? target[0] : void 0;
    return first === null ? void 0 : first;
  }

  // node_modules/motion-dom/dist/es/render/store.mjs
  var nodeStore = /* @__PURE__ */ new WeakMap();

  // node_modules/motion-dom/dist/es/utils/is-html-element.mjs
  function isHTMLElement(element) {
    return isObject(element) && "offsetHeight" in element && !("ownerSVGElement" in element);
  }

  // node_modules/motion-dom/dist/es/utils/is-svg-element.mjs
  function isSVGElement(element) {
    return isObject(element) && "ownerSVGElement" in element;
  }

  // node_modules/motion-dom/dist/es/scope/active.mjs
  var activeScope = {};
  function addToScope(cleanup) {
    activeScope.current?.add(cleanup);
    return cleanup;
  }
  var bindToScope = (callback) => activeScope.current ? activeScope.current.bind(callback) : callback;

  // node_modules/motion-dom/dist/es/utils/resolve-elements.mjs
  function resolveElements(elementOrSelector, scope, selectorCache) {
    if (elementOrSelector == null) {
      return [];
    }
    if (elementOrSelector instanceof EventTarget) {
      return [elementOrSelector];
    } else if (typeof elementOrSelector === "string") {
      const root = scope ? scope.current : activeScope.current?.root || document;
      const elements = selectorCache?.[elementOrSelector] ?? root.querySelectorAll(elementOrSelector);
      return elements ? Array.from(elements) : [];
    }
    return Array.from(elementOrSelector).filter((element) => element != null);
  }

  // node_modules/motion-dom/dist/es/projection/geometry/models.mjs
  var createAxis = () => ({ min: 0, max: 0 });
  var createBox = () => ({
    x: createAxis(),
    y: createAxis()
  });

  // node_modules/motion-dom/dist/es/node/MotionNode.mjs
  var noProps = {};
  var batches = /* @__PURE__ */ new Map();
  function getBatch(step) {
    let batch = batches.get(step);
    if (!batch) {
      const created = {
        nodes: [],
        flush: () => {
          const { nodes } = created;
          created.nodes = [];
          for (let i = 0; i < nodes.length; i++)
            nodes[i].flush();
          created.nodes.length && step(created.flush);
        }
      };
      batches.set(step, batch = created);
    }
    return batch;
  }
  var MotionNode = class {
    /**
     * @param step - The frameloop step writes are scheduled in. Defaults
     * to `frame.render`. Nodes that feed a render loop running in
     * `frame.render` (GPU scenes) should write in `frame.preRender`.
     * @param isSync - During a frame, write each change as it's made
     * rather than in `step`, for subjects a write can't make the browser
     * lay out, like plain objects and 3D scenes. Outside a frame, changes
     * still wait for `step`.
     */
    constructor(step = frame.render, isSync) {
      this.step = step;
      this.isSync = isSync;
      this.current = null;
      this.latestValues = {};
      this.values = /* @__PURE__ */ new Map();
      this.bindings = {};
      this.pending = [];
      this.numPending = 0;
      this.batch = getBatch(step);
    }
    /**
     * Bind `value` to `name`, writing it with `render` whenever it changes.
     *
     * @param render - Writes to the subject. Reads `latestValues`, or the
     * motion value itself. Keys that write the same thing pass the same
     * function, marked `shared`.
     */
    set(name, value, render) {
      this.unbind(name);
      const { latestValues, isSync, onChange: notify } = this;
      const binding = {
        render,
        value,
        onChange: void 0
      };
      this.bindings[name] = binding;
      if (value) {
        this.values.set(name, value);
        const latest = value.get();
        if (latest !== void 0) {
          latestValues[name] = latest;
          render && !this.isSilent && this.schedule(render);
        }
        value.addChangeSubscriber(binding.onChange = (v) => {
          if (isSync && frameData.isProcessing) {
            render?.(v);
          } else {
            latestValues[name] = v;
            notify?.call(this, name);
            render && this.schedule(render);
          }
        });
      } else if (render) {
        this.schedule(render);
      }
      return () => {
        if (this.bindings[name] === binding) {
          this.unbind(name);
          this.values.delete(name);
        }
      };
    }
    unbind(name) {
      const binding = this.bindings[name];
      if (!binding)
        return;
      const { render } = binding;
      this.stop(binding);
      if (render) {
        if (render.shared) {
          this.schedule(render);
        } else {
          const { pending } = this;
          for (let i = 0; i < this.numPending; i++) {
            if (pending[i] === render) {
              pending[i] = pending[--this.numPending];
            }
          }
        }
      }
      this.bindings[name] = void 0;
    }
    /**
     * Stop a binding listening to its value.
     */
    stop({ value, onChange, stop }) {
      onChange && value.removeChangeSubscriber(onChange);
      stop?.();
    }
    /**
     * Bind a key to the subject, with the motion value it has, if any.
     */
    bindValue(name, value) {
      this.bind ? this.bind(this.current, this, name, value) : this.set(name, value);
    }
    /**
     * Add a motion value and bind it to the subject, if there is one.
     * A value that starts undefined (it's read from the subject when it
     * animates) leaves the key's latest value in place.
     */
    addValue(name, value) {
      if (value === this.values.get(name))
        return;
      if (this.current)
        return this.bindValue(name, value);
      this.unbind(name);
      this.values.set(name, value);
      const latest = value.get();
      if (latest !== void 0)
        this.latestValues[name] = latest;
    }
    /**
     * Remove a motion value and what binds it to the subject.
     */
    removeValue(name) {
      this.unbind(name);
      this.values.delete(name);
      delete this.latestValues[name];
    }
    getValue(name, defaultValue) {
      let value = this.values.get(name);
      if (!value && defaultValue !== void 0) {
        value = motionValue(defaultValue ?? this.getDefaultValue?.(name), {
          owner: this
        });
        this.addValue(name, value);
      }
      return value;
    }
    /**
     * The current value of a key, read from the subject if the node has
     * never been given one.
     */
    readValue(name, target) {
      return this.latestValues[name] ?? (this.current && this.read?.(this.current, name, target));
    }
    queue(render) {
      const { pending, numPending } = this;
      for (let i = 0; i < numPending; i++) {
        if (pending[i] === render)
          return;
      }
      pending[this.numPending++] = render;
    }
    /**
     * Have the node flushed in its step. `immediate`, so a flush asked
     * for by something else in the same step runs in this frame.
     */
    requestFlush() {
      if (this.isScheduled)
        return;
      this.isScheduled = true;
      const { batch } = this;
      batch.nodes.length || this.step(batch.flush, false, true);
      batch.nodes.push(this);
    }
    schedule(render) {
      this.requestFlush();
      this.queue(render);
    }
    /**
     * Run the pending writes. Resetting the count first means a write
     * scheduled while flushing lands in the next frame, as with the
     * frameloop itself.
     */
    flush() {
      this.isScheduled = false;
      if (this.isAllPending) {
        this.isAllPending = false;
        this.queueAll();
      }
      const { pending, numPending } = this;
      this.numPending = 0;
      for (let i = 0; i < numPending; i++)
        pending[i]();
    }
    /**
     * Queue every key that has a value, or with `test`, those it passes.
     * One that hasn't been read from the subject yet has nothing to
     * write, and writing first could change what is read.
     */
    queueAll(test3) {
      const { bindings, latestValues } = this;
      for (const name in bindings) {
        const render = bindings[name]?.render;
        render && latestValues[name] !== void 0 && (!test3 || test3(name)) && this.queue(render);
      }
    }
    /**
     * Write every key now, e.g. so the subject can be measured.
     */
    render() {
      if (!this.current)
        return;
      this.isAllPending = true;
      this.flush();
    }
    measureViewportBox() {
      return createBox();
    }
    getProps() {
      return noProps;
    }
  };

  // node_modules/motion-dom/dist/es/effects/utils/create-effect.mjs
  function createEffect(addValue, { step, sync, nodes, ...options } = {}) {
    const own = /* @__PURE__ */ new WeakMap();
    const state = (subject) => {
      const node = nodes?.get(subject);
      return node?.bind === addValue ? node : own.get(subject);
    };
    const getNode = (subject) => {
      let node = state(subject);
      if (!node) {
        node = new MotionNode(step, sync);
        node.current = subject;
        node.bind = addValue;
        node.read = options.read;
        (nodes && !nodes.has(subject) ? nodes : own).set(subject, node);
      }
      return node;
    };
    const effect = (subject, values) => {
      const node = getNode(subject);
      const subscriptions = [];
      for (const key in values) {
        subscriptions.push(addValue(subject, node, key, values[key]));
      }
      return () => {
        for (const cancel of subscriptions)
          cancel();
      };
    };
    return Object.assign(effect, options, {
      get: (subject, key) => state(subject)?.getValue(key),
      flush: (subject) => state(subject)?.flush(),
      state,
      node: getNode
    });
  }

  // node_modules/motion-dom/dist/es/effects/style/index.mjs
  var sharedRender = (node, name, create) => {
    const shared = node.shared || (node.shared = {});
    return shared[name] || (shared[name] = Object.assign(create(), { shared: true }));
  };
  var svgLength = /^(c[xy]|r[xy]?)$/;
  var styleValue = (node, key) => getValueAsType(node.latestValues[key], numberValueTypes[key] || (svgLength.test(key) ? px : void 0));
  var noTemplateTransforms = {};
  var getTransformRender = (element, node, key) => {
    const render = sharedRender(node, "transform", () => {
      const keys2 = [];
      const isAnimating = (key2) => node.values?.get(key2)?.isAnimating();
      const order2 = node.scheduleRender ? void 0 : keys2;
      const { style } = element;
      const isSVG = element.ownerSVGElement !== void 0 && element.tagName !== "svg";
      const render2 = () => {
        transformGroups.get(element)?.check();
        const { latestValues } = node;
        if (latestValues.transform)
          return;
        const { transformTemplate } = node.getProps();
        const transform = buildTransform(latestValues, transformTemplate ? {} : noTemplateTransforms, transformTemplate, order2);
        const isHeld2 = transform === "none" && style.transform && style.transform !== "none" && keys2.some(isAnimating);
        style.transform = isHeld2 ? "translateX(0px)" : transform;
        isHeld2 && node.schedule?.(render2);
        if (isSVG) {
          style.transformOrigin || (style.transformOrigin = "50% 50%");
          style.transformBox || (style.transformBox = latestValues.transformBox || node.getProps().style?.transformBox || "fill-box");
        }
      };
      return Object.assign(render2, { keys: keys2 });
    });
    const { keys } = render;
    const order = key ? transformPropOrder.indexOf(key) : -1;
    if (order >= 0 && !keys.includes(key)) {
      let i = keys.length;
      while (i && transformPropOrder.indexOf(keys[i - 1]) > order)
        i--;
      keys.splice(i, 0, key);
    }
    return render;
  };
  var getStyleRender = (element, node, key) => transformProps.has(key) ? getTransformRender(element, node, key) : key.startsWith("origin") ? sharedRender(node, "origin", () => () => {
    element.style.transformOrigin = `${styleValue(node, "originX") ?? "50%"} ${styleValue(node, "originY") ?? "50%"} ${styleValue(node, "originZ") ?? 0}`;
  }) : getValueRender(element, node, key);
  var getValueRender = (element, node, key) => {
    const isComposited = acceleratedValues.has(key);
    return () => {
      if (!isComposited) {
        const value = node.values?.get(key);
        value?.isAnimating() && repaintHook.mark?.(element, value);
      }
      setStyle(element, key, styleValue(node, key));
    };
  };
  var addStyleValue = (element, node, key, value) => node.set(key, value, getStyleRender(element, node, key));
  var isStyleSubject = (subject) => isHTMLElement(subject) || isSVGElement(subject);
  var readStyleValue = (element, key) => {
    if (transformProps.has(key)) {
      return readTransformValue(element, key);
    }
    const computedStyle = getComputedStyle(element);
    const value = isCSSVar(key) ? computedStyle.getPropertyValue(key) : computedStyle[key];
    return typeof value === "string" && value.trim() || 0;
  };
  var styleSubjectEffect = /* @__PURE__ */ createEffect(addStyleValue, {
    nodes: nodeStore
  });

  // node_modules/motion-dom/dist/es/render/dom/utils/camel-to-dash.mjs
  function camelToDash(str) {
    return str.replace(/([A-Z])/g, (match) => `-${match.toLowerCase()}`);
  }

  // node_modules/motion-dom/dist/es/render/svg/utils/build-attrs.mjs
  var cssStyleProperties = [
    "transform",
    "opacity",
    "clipPath",
    "filter",
    "offsetDistance",
    "offsetPath",
    "offsetRotate",
    "offsetAnchor"
  ];

  // node_modules/motion-dom/dist/es/effects/attr/index.mjs
  function canSetAsProperty(element, name) {
    if (!(name in element))
      return false;
    const descriptor = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(element), name) || Object.getOwnPropertyDescriptor(element, name);
    return descriptor && typeof descriptor.set === "function";
  }
  var getAttrRender = (element, { latestValues }, key, name = key) => {
    const isProp = canSetAsProperty(element, name);
    if (!isProp && (name.startsWith("data") || name.startsWith("aria"))) {
      name = camelToDash(name);
    }
    const type = numberValueTypes[key] || numberValueTypes[name];
    return isProp ? () => {
      element[name] = getValueAsType(latestValues[key], numberValueTypes[key]);
    } : () => {
      const v = getValueAsType(latestValues[key], type);
      if (v === null || v === void 0) {
        element.removeAttribute(name);
      } else {
        element.setAttribute(name, String(v));
      }
    };
  };

  // node_modules/motion-dom/dist/es/effects/svg/index.mjs
  var isSVGStyle = (key) => transformProps.has(key) || key.startsWith("origin") || isCSSVar(key);
  var getSVGValueRender = (element, node, key) => {
    const { latestValues } = node;
    if (key.startsWith("path") && !transformProps.has(key)) {
      return key === "pathOffset" ? () => {
        element.setAttribute("pathLength", "1");
        element.setAttribute("stroke-dashoffset", `${-latestValues.pathOffset}`);
      } : sharedRender(node, "dash", () => () => {
        const { pathLength = 1, pathSpacing } = latestValues;
        element.setAttribute("pathLength", "1");
        element.setAttribute("stroke-dasharray", `${pathLength} ${pathSpacing ?? 1 - Number(pathLength)}`);
      });
    }
    if (key.startsWith("attr")) {
      return getAttrRender(element, node, key, convertAttrKey(key));
    }
    if (key === "d") {
      return () => {
        const d = latestValues.d?.replace(/path\(|["')]/g, "");
        d === void 0 ? element.removeAttribute(key) : element.setAttribute(key, d);
      };
    }
    return (isSVGStyle(key) || key in element.style && !(key === "offset" && element.tagName === "stop") ? getStyleRender : getAttrRender)(element, node, key);
  };
  var addSVGValue = (element, node, key, value) => node.set(key, value, getSVGValueRender(element, node, key));
  var readSVGValue = (element, key) => {
    if (transformProps.has(key)) {
      return numberValueTypes[key]?.default || 0;
    }
    if (isCSSVar(key) || cssStyleProperties.includes(key)) {
      return readStyleValue(element, key) || element.getAttribute(camelToDash(key)) || 0;
    }
    key = convertAttrKey(key);
    return element.getAttribute(camelToDash(key)) ?? element.getAttribute(key) ?? void 0;
  };
  var svgSubjectEffect = /* @__PURE__ */ createEffect(addSVGValue, {
    nodes: nodeStore
  });
  function convertAttrKey(key) {
    return key.replace(/^attr([A-Z])/, (_, firstChar) => firstChar.toLowerCase());
  }

  // node_modules/motion-dom/dist/es/projection/geometry/conversion.mjs
  function convertBoundingBoxToBox({ top, left, right, bottom }) {
    return {
      x: { min: left, max: right },
      y: { min: top, max: bottom }
    };
  }
  function transformBoxPoints(point, transformPoint) {
    if (!transformPoint)
      return point;
    const topLeft = transformPoint({ x: point.left, y: point.top });
    const bottomRight = transformPoint({ x: point.right, y: point.bottom });
    return {
      top: topLeft.y,
      left: topLeft.x,
      bottom: bottomRight.y,
      right: bottomRight.x
    };
  }

  // node_modules/motion-dom/dist/es/projection/utils/measure-viewport-box.mjs
  function measureViewportBox(instance, transformPoint) {
    return convertBoundingBoxToBox(transformBoxPoints(instance.getBoundingClientRect(), transformPoint));
  }

  // node_modules/motion-dom/dist/es/animation/animate/element.mjs
  var attachHooks = () => {
    Object.assign(styleSubjectEffect, {
      test: isStyleSubject,
      read: readStyleValue
    });
    Object.assign(svgSubjectEffect, { test: isSVGElement, read: readSVGValue });
    return [styleSubjectEffect, svgSubjectEffect];
  };
  var elementEffects = /* @__PURE__ */ attachHooks();
  function measureNode() {
    return measureViewportBox(this.current);
  }
  function getElementNode(element) {
    const effect = elementEffects[isSVGElement(element) ? 1 : 0];
    const node = nodeStore.get(element) || effect.node(element);
    if (!node.KeyframeResolver) {
      node.KeyframeResolver = DOMKeyframesResolver;
      node.measureViewportBox = measureNode;
      node.read || (node.read = effect.read);
    }
    return node;
  }
  function animateElement(element, keyframes2, transition, node = getElementNode(element), animationRef) {
    activeScope.current?.track(element);
    return animateValues((key) => node.getValue(key, null), keyframes2, transition, node, animationRef);
  }

  // node_modules/motion-dom/dist/es/effects/prop/index.mjs
  var propEffect = /* @__PURE__ */ createEffect((subject, state, key, value) => {
    return state.set(key, value, (latest = value.get()) => {
      subject[key] = latest;
    });
  }, {
    test: (subject) => isObject(subject),
    read: (subject, key) => {
      const value = subject[key];
      return typeof value === "string" || typeof value === "number" ? value : void 0;
    },
    sync: true
  });

  // node_modules/motion-dom/dist/es/animation/animate/single-value.mjs
  function animateSingleValue(value, keyframes2, options) {
    supportPlayback();
    const motionValue$1 = isMotionValue(value) ? value : motionValue(value);
    motionValue$1.run(startValueAnimation(void 0, "", motionValue$1, keyframes2, options));
    return motionValue$1.animation;
  }

  // node_modules/framer-motion/dist/es/animation/utils/is-dom-keyframes.mjs
  function isDOMKeyframes(keyframes2) {
    return typeof keyframes2 === "object" && !Array.isArray(keyframes2);
  }

  // node_modules/framer-motion/dist/es/animation/animate/resolve-subjects.mjs
  function resolveSubjects(subject, keyframes2, scope, selectorCache) {
    if (subject == null) {
      return [];
    }
    if (typeof subject === "string" && isDOMKeyframes(keyframes2)) {
      return resolveElements(subject, scope, selectorCache);
    } else if (subject instanceof NodeList) {
      return Array.from(subject);
    } else if (Array.isArray(subject)) {
      return subject.filter((s) => s != null);
    } else {
      return [subject];
    }
  }

  // node_modules/framer-motion/dist/es/animation/sequence/utils/calc-repeat-duration.mjs
  function calculateRepeatDuration(duration, repeat, repeatDelay) {
    return duration * (repeat + 1) + repeatDelay * repeat;
  }

  // node_modules/framer-motion/dist/es/animation/sequence/utils/calc-time.mjs
  function calcLabelTime(position, labels) {
    if (labels.has(position))
      return labels.get(position);
    const [, name, offset] = position.match(/^(.+?)([+-][\d.]+)$/) || [];
    return labels.has(name) ? Math.max(0, labels.get(name) + parseFloat(offset)) : void 0;
  }
  function calcNextTime(current, next, prev, labels) {
    if (typeof next === "number") {
      return next;
    } else if (next.startsWith("-") || next.startsWith("+")) {
      return Math.max(0, current + parseFloat(next));
    } else if (next === "<") {
      return prev;
    } else if (next.startsWith("<")) {
      return Math.max(0, prev + parseFloat(next.slice(1)));
    } else {
      return calcLabelTime(next, labels) ?? current;
    }
  }

  // node_modules/framer-motion/dist/es/animation/sequence/utils/edit.mjs
  function eraseKeyframes(sequence, startTime, endTime2) {
    for (let i = 0; i < sequence.length; i++) {
      const keyframe = sequence[i];
      if (keyframe.at > startTime && keyframe.at < endTime2) {
        removeItem(sequence, keyframe);
        i--;
      }
    }
  }
  function addKeyframes(sequence, keyframes2, easing, offset, startTime, endTime2) {
    let latest = latestKeyframes.get(sequence);
    if (latest === void 0) {
      latest = -Infinity;
      for (const { at: at2 } of sequence)
        if (at2 > latest)
          latest = at2;
    }
    latest > startTime && eraseKeyframes(sequence, startTime, endTime2);
    for (let i = 0; i < keyframes2.length; i++) {
      const at2 = mixNumber(startTime, endTime2, offset[i]);
      if (at2 > latest)
        latest = at2;
      sequence.push({
        value: keyframes2[i],
        at: at2,
        easing: getEasingForSegment(easing, i)
      });
    }
    latestKeyframes.set(sequence, latest);
  }
  var latestKeyframes = /* @__PURE__ */ new WeakMap();

  // node_modules/framer-motion/dist/es/animation/sequence/utils/normalize-times.mjs
  function normalizeTimes(times, repeat, repeatDelayUnits = 0) {
    const totalUnits = repeat + 1 + repeat * repeatDelayUnits;
    for (let i = 0; i < times.length; i++) {
      times[i] = times[i] / totalUnits;
    }
  }

  // node_modules/framer-motion/dist/es/animation/sequence/utils/sort.mjs
  function compareByTime(a, b) {
    if (a.at === b.at) {
      if (a.value === null)
        return 1;
      if (b.value === null)
        return -1;
      return 0;
    } else {
      return a.at - b.at;
    }
  }

  // node_modules/framer-motion/dist/es/animation/sequence/create.mjs
  var defaultSegmentEasing = "easeInOut";
  var MAX_REPEAT = 20;
  function createAnimationsFromSequence(sequence, { defaultTransition = {}, ...sequenceTransition } = {}, scope, generators, info) {
    const defaultDuration2 = defaultTransition.duration || 0.3;
    const animationDefinitions = /* @__PURE__ */ new Map();
    const sequences = /* @__PURE__ */ new Map();
    const elementCache = {};
    const timeLabels = /* @__PURE__ */ new Map();
    let prevTime = 0;
    let currentTime = 0;
    let totalDuration = 0;
    const resolveSequence = (sequence2, base) => {
      let sequenceEnd = base;
      const resolveTime = (at2) => typeof at2 === "number" ? base + at2 : calcNextTime(currentTime, at2, prevTime, timeLabels);
      for (let i = 0; i < sequence2.length; i++) {
        const segment = sequence2[i];
        if (typeof segment === "string") {
          timeLabels.set(segment, currentTime);
          continue;
        } else if (!Array.isArray(segment)) {
          const start = segment.at === void 0 ? currentTime : resolveTime(segment.at);
          if ("sequence" in segment) {
            prevTime = currentTime = start;
            currentTime = resolveSequence(segment.sequence, start);
            prevTime = start;
            sequenceEnd = Math.max(sequenceEnd, currentTime);
          } else {
            timeLabels.set(segment.name, start);
          }
          continue;
        }
        let [subject, keyframes2, transition = {}] = segment;
        if (transition.at !== void 0) {
          currentTime = resolveTime(transition.at);
        }
        let maxDuration2 = 0;
        const resolveValueSequence = (valueKeyframes, valueTransition, valueSequence, elementIndex = 0, numSubjects = 0) => {
          const valueKeyframesAsList = keyframesAsList(valueKeyframes);
          const { delay = 0, times = defaultOffset(valueKeyframesAsList), type = defaultTransition.type || "keyframes", repeat, repeatType, repeatDelay = 0, ...remainingTransition } = valueTransition;
          let { ease: ease2 = defaultTransition.ease || "easeOut", duration } = valueTransition;
          valueSequence.mixer || (valueSequence.mixer = valueTransition.mixer);
          const calculatedDelay = typeof delay === "function" ? delay(elementIndex, numSubjects) : delay;
          const numKeyframes = valueKeyframesAsList.length;
          const createGenerator = isGenerator(type) ? type : generators?.[type || "keyframes"];
          if (numKeyframes <= 2 && createGenerator) {
            let absoluteDelta = 100;
            if (numKeyframes === 2 && isNumberKeyframesArray(valueKeyframesAsList)) {
              const delta = valueKeyframesAsList[1] - valueKeyframesAsList[0];
              absoluteDelta = Math.abs(delta);
            }
            const springTransition = {
              ...defaultTransition,
              ...remainingTransition
            };
            if (duration !== void 0) {
              springTransition.duration = secondsToMilliseconds(duration);
            }
            const springEasing = createGeneratorEasing(springTransition, absoluteDelta, createGenerator);
            ease2 = springEasing.ease;
            duration = springEasing.duration;
          }
          duration ?? (duration = defaultDuration2);
          const startTime = currentTime + calculatedDelay;
          if (times.length === 1 && times[0] === 0) {
            times[1] = 1;
          }
          const remainder = times.length - valueKeyframesAsList.length;
          remainder > 0 && fillOffset(times, remainder);
          valueKeyframesAsList.length === 1 && valueKeyframesAsList.unshift(null);
          if (repeat) {
            typeof process !== "undefined" && true && warning(repeat < MAX_REPEAT, `Sequence segments can't repeat ${repeat} times — ignoring repeat option. Use a value below ${MAX_REPEAT} or apply repeat at the sequence level instead.`);
          }
          if (repeat && repeat < MAX_REPEAT) {
            const repeatDelayUnits = duration > 0 ? repeatDelay / duration : 0;
            duration = calculateRepeatDuration(duration, repeat, repeatDelay);
            const originalKeyframes = [...valueKeyframesAsList];
            const originalTimes = [...times];
            ease2 = Array.isArray(ease2) ? [...ease2] : [ease2];
            const originalEase = [...ease2];
            const isFlipping = repeatType === "reverse" || repeatType === "mirror";
            let flippedKeyframes = originalKeyframes;
            let flippedEases = originalEase;
            if (isFlipping) {
              flippedKeyframes = [...originalKeyframes].reverse();
              if (repeatType === "reverse") {
                flippedEases = [...originalEase].reverse().map((e) => typeof e === "function" ? reverseEasing(e) : e);
              }
            }
            for (let repeatIndex = 0; repeatIndex < repeat; repeatIndex++) {
              const isFlipped = isFlipping && repeatIndex % 2 === 0;
              const iterKeyframes = isFlipped ? flippedKeyframes : originalKeyframes;
              const iterEase = isFlipped ? flippedEases : originalEase;
              const iterStartOffset = (repeatIndex + 1) * (1 + repeatDelayUnits);
              if (repeatDelayUnits > 0) {
                valueKeyframesAsList.push(valueKeyframesAsList[valueKeyframesAsList.length - 1]);
                times.push(iterStartOffset);
                ease2.push("linear");
              }
              valueKeyframesAsList.push(...iterKeyframes);
              for (let keyframeIndex = 0; keyframeIndex < iterKeyframes.length; keyframeIndex++) {
                times.push(originalTimes[keyframeIndex] + iterStartOffset);
                ease2.push(keyframeIndex === 0 ? "linear" : getEasingForSegment(iterEase, keyframeIndex - 1));
              }
            }
            normalizeTimes(times, repeat, repeatDelayUnits);
          }
          const targetTime = startTime + duration;
          addKeyframes(valueSequence, valueKeyframesAsList, ease2, times, startTime, targetTime);
          maxDuration2 = Math.max(calculatedDelay + duration, maxDuration2);
          totalDuration = Math.max(targetTime, totalDuration);
        };
        if (isMotionValue(subject)) {
          const subjectSequence = getSubjectSequence(subject, sequences);
          resolveValueSequence(keyframes2, transition, getValueSequence("default", subjectSequence));
        } else {
          const subjects = resolveSubjects(subject, keyframes2, scope, elementCache);
          const numSubjects = subjects.length;
          for (let subjectIndex = 0; subjectIndex < numSubjects; subjectIndex++) {
            keyframes2 = keyframes2;
            transition = transition;
            const thisSubject = subjects[subjectIndex];
            const subjectSequence = getSubjectSequence(thisSubject, sequences);
            for (const key in keyframes2) {
              resolveValueSequence(keyframes2[key], getValueTransition2(transition, key), getValueSequence(key, subjectSequence), subjectIndex, numSubjects);
            }
          }
        }
        prevTime = currentTime;
        currentTime += maxDuration2;
        sequenceEnd = Math.max(sequenceEnd, currentTime);
      }
      return sequenceEnd;
    };
    resolveSequence(sequence, 0);
    if (info) {
      info.duration = totalDuration;
      info.labels = timeLabels;
    }
    const { type: _type, ...remainingDefaultTransition } = defaultTransition;
    sequences.forEach((valueSequences, element) => {
      for (const key in valueSequences) {
        const valueSequence = valueSequences[key];
        valueSequence.sort(compareByTime);
        const keyframes2 = [];
        const valueOffset = [];
        const valueEasing = [];
        for (let i = 0; i < valueSequence.length; i++) {
          const { at: at2, value, easing } = valueSequence[i];
          keyframes2.push(value);
          valueOffset.push(progress(0, totalDuration, at2));
          valueEasing.push(easing || "easeOut");
        }
        if (valueOffset[0] !== 0) {
          valueOffset.unshift(0);
          keyframes2.unshift(keyframes2[0]);
          valueEasing.unshift(defaultSegmentEasing);
        }
        if (valueOffset[valueOffset.length - 1] !== 1) {
          valueOffset.push(1);
          keyframes2.push(null);
        }
        if (!animationDefinitions.has(element)) {
          animationDefinitions.set(element, {
            keyframes: {},
            transition: {}
          });
        }
        const definition = animationDefinitions.get(element);
        definition.keyframes[key] = keyframes2;
        definition.transition[key] = {
          ...remainingDefaultTransition,
          duration: totalDuration,
          ease: valueEasing,
          times: valueOffset,
          mixer: valueSequence.mixer || defaultTransition.mixer,
          ...sequenceTransition
        };
      }
    });
    return animationDefinitions;
  }
  function getSubjectSequence(subject, sequences) {
    !sequences.has(subject) && sequences.set(subject, {});
    return sequences.get(subject);
  }
  function getValueSequence(name, sequences) {
    if (!sequences[name])
      sequences[name] = [];
    return sequences[name];
  }
  function keyframesAsList(keyframes2) {
    return Array.isArray(keyframes2) ? keyframes2 : [keyframes2];
  }
  function getValueTransition2(transition, key) {
    return transition && transition[key] ? {
      ...transition,
      ...transition[key]
    } : { ...transition };
  }
  var isNumber = (keyframe) => typeof keyframe === "number";
  var isNumberKeyframesArray = (keyframes2) => keyframes2.every(isNumber);

  // node_modules/framer-motion/dist/es/animation/animate/subject.mjs
  function isSingleValue(subject, keyframes2) {
    return isMotionValue(subject) || typeof subject === "number" || typeof subject === "string" && !isDOMKeyframes(keyframes2);
  }
  function animateSubject(subject, keyframes2, options, scope, animationRef) {
    const animations = [];
    if (isSingleValue(subject, keyframes2)) {
      animations.push(animateSingleValue(subject, isDOMKeyframes(keyframes2) ? keyframes2.default || keyframes2 : keyframes2, options ? options.default || options : options));
    } else {
      if (subject == null) {
        return animations;
      }
      const subjects = resolveSubjects(subject, keyframes2, scope);
      const numSubjects = subjects.length;
      const ref = animationRef || {};
      invariant(Boolean(numSubjects), "No valid elements provided.", "no-valid-elements");
      for (let i = 0; i < numSubjects; i++) {
        const thisSubject = subjects[i];
        const transition = typeof options?.delay === "function" ? { ...options, delay: options.delay(i, numSubjects) } : options;
        if (thisSubject instanceof Element) {
          animations.push(...animateElement(thisSubject, keyframes2, transition, void 0, ref));
        } else {
          animations.push(...animateEffectSubject(findEffect(thisSubject) ?? propEffect, thisSubject, keyframes2, transition, void 0, ref));
        }
      }
      animationRef || ref.animation?.start();
    }
    return animations;
  }

  // node_modules/framer-motion/dist/es/animation/animate/sequence.mjs
  function animateSequence(sequence, options, scope, info) {
    const animations = [];
    const processedSequence = sequence.map((segment) => {
      if (Array.isArray(segment) && typeof segment[0] === "function") {
        const callback = segment[0];
        const mv = motionValue(0);
        mv.on("change", callback);
        if (segment.length === 1) {
          return [mv, [0, 1]];
        } else if (segment.length === 2) {
          return [mv, [0, 1], segment[1]];
        } else {
          return [mv, segment[1], segment[2]];
        }
      }
      return segment;
    });
    const animationDefinitions = createAnimationsFromSequence(processedSequence, options, scope, { spring }, info);
    const reduceMotion = options?.reduceMotion ?? options?.defaultTransition?.reduceMotion;
    const ref = {};
    animationDefinitions.forEach(({ keyframes: keyframes2, transition }, subject) => {
      animations.push(...animateSubject(subject, keyframes2, {
        ...transition,
        reduceMotion
      }, void 0, ref));
    });
    ref.animation?.start();
    return animations;
  }

  // node_modules/framer-motion/dist/es/animation/timeline/index.mjs
  var markerId = 0;
  function inRepeat({ repeat = 0, repeatDelay = 0, repeatType = "loop", delay = 0 }, duration, time2, index) {
    const cycle = duration + repeatDelay;
    const isSplit = index === void 0;
    if (isSplit) {
      const t = Math.max(0, time2 - delay);
      index = cycle && t > 0 ? Math.min(repeat, Math.ceil(t / cycle - 1e-9) - 1) : 0;
      time2 = Math.min(t - index * cycle, duration);
    }
    if (repeatType !== "loop" && index % 2)
      time2 = duration - time2;
    return [index, isSplit ? time2 : delay + index * cycle + time2];
  }
  function withAt(segment, at2) {
    const copy = [...segment];
    const i = typeof copy[0] === "function" ? Math.max(1, copy.length - 1) : 2;
    copy[i] = { ...copy[i], at: at2 };
    return copy;
  }
  var label = (name, at2) => at2 === void 0 ? name : { name, at: at2 };
  function rewind(animation) {
    animation.pause();
    animation.time = 0;
    animation.stop();
  }
  var Timeline = class _Timeline {
    /**
     * `animations` are already running animations of `items`, as
     * animate() makes them. The timeline plays these until it's first
     * changed, so it costs nothing over the animations themselves until
     * then.
     */
    constructor(items = [], options = {}, animations) {
      this.options = options;
      this.entries = [];
      this.repeatIndex = 0;
      this.prevTime = 0;
      this.markers = [];
      this.labels = /* @__PURE__ */ new Map();
      this.totalDuration = 0;
      this.isDirty = false;
      this.isDone = false;
      this.isRebuilding = false;
      this.playbackSpeed = 1;
      this.motionScope = activeScope.current;
      this.isKilled = false;
      this.isWrapped = false;
      this.stop = () => {
        this.flush();
        this.group?.stop();
      };
      supportPlayback();
      this.isPaused = options.autoplay === false;
      this.newFinished();
      items.forEach((item) => this.add(item));
      if (animations) {
        this.isDirty = false;
        this.isWrapped = true;
        this.group = new GroupAnimationWithThen(animations);
        this.watch();
      } else {
        this.invalidate();
        this.flush();
      }
    }
    /**
     * Add a segment, label or timeline. `at` overrides any `at` already
     * on the segment. The item itself is the handle for `move()` and
     * `remove()`.
     */
    add(item, at2) {
      if (item instanceof _Timeline)
        item.adopt(this);
      return this.push({ item, at: at2 });
    }
    /**
     * Fire a callback when the playhead crosses `at`, in either direction.
     * It receives the direction: 1 forwards, -1 backwards.
     */
    call(callback, at2) {
      return this.push({
        item: callback,
        at: at2,
        marker: { name: "_m" + markerId++, time: 0, callback }
      });
    }
    /**
     * Pause when the playhead reaches `at`.
     */
    addPause(at2, callback) {
      return this.push({
        item: callback || {},
        at: at2,
        marker: { name: "_m" + markerId++, time: 0, callback, pause: true }
      });
    }
    /**
     * Change where an item starts.
     */
    move(item, at2) {
      this.entries.forEach((entry) => {
        if (entry.item === item)
          entry.at = at2;
      });
      return this.invalidate();
    }
    /**
     * Remove a segment, label, callback or timeline.
     */
    remove(item) {
      if (item instanceof _Timeline)
        item.parent = void 0;
      this.entries = this.entries.filter((entry) => entry.item !== item);
      return this.invalidate();
    }
    clear() {
      this.entries = [];
      return this.invalidate();
    }
    /**
     * The time of a label in seconds, or `undefined` if there's no label
     * with this name.
     */
    getLabelTime(name) {
      this.flush();
      return this.labels.get(name);
    }
    /**
     * Jump to a time in seconds or a label.
     */
    seek(position) {
      this.time = this.resolve(position);
      return this;
    }
    /**
     * Play forwards or backwards to a time or label, then pause there.
     */
    playTo(position) {
      const stopAt = this.resolve(position);
      const duration = this.iterationDuration;
      const time2 = this.time;
      const [index] = inRepeat(this.options, duration, time2);
      const target = inRepeat(this.options, duration, stopAt, index)[1];
      const speed = Math.abs(this.speed);
      this.speed = target < time2 ? -speed : speed;
      this.stopAt = stopAt;
      this.clock || this.invalidate();
      this.play();
      return this;
    }
    reverse() {
      this.speed = -this.speed;
      this.play();
      return this;
    }
    get progress() {
      return this.duration ? this.time / this.duration : 0;
    }
    set progress(progress2) {
      this.time = progress2 * this.duration;
    }
    get time() {
      return this.active()?.time ?? 0;
    }
    set time(time2) {
      this.flush();
      this.prevTime = time2;
      this.group && (this.group.time = time2);
      this.repeatIndex = this.currentRepeat();
    }
    get speed() {
      return this.playbackSpeed;
    }
    set speed(speed) {
      this.playbackSpeed = speed;
      this.group && (this.group.speed = speed);
    }
    get duration() {
      this.flush();
      return this.isWrapped ? this.group.duration : this.totalDuration;
    }
    get iterationDuration() {
      this.flush();
      return this.isWrapped ? this.group.iterationDuration : this.totalDuration;
    }
    get state() {
      return this.active()?.state ?? "idle";
    }
    get startTime() {
      return this.active()?.startTime ?? null;
    }
    play() {
      this.flush();
      this.isPaused = false;
      this.group?.play();
      if (this.isDone) {
        this.newFinished();
        this.watch();
      }
    }
    pause() {
      this.flush();
      this.isPaused = true;
      this.group?.pause();
    }
    cancel() {
      this.flush();
      this.group?.cancel();
    }
    complete() {
      this.flush();
      this.group?.complete();
    }
    attachTimeline(timeline) {
      supportTimelines();
      this.flush();
      this.scrollTimeline = timeline;
      this.detachScroll = this.group?.attachTimeline(timeline);
      return () => {
        this.scrollTimeline = void 0;
        this.detachScroll?.();
      };
    }
    then(onResolve, onReject) {
      return this.finished.then(onResolve, onReject);
    }
    /**
     * The current animations, if any are running. Skipped animations
     * (skipAnimations, reduced motion) can leave the group empty.
     */
    active() {
      this.flush();
      return this.group?.animations.length ? this.group : void 0;
    }
    push(entry) {
      this.entries.push(entry);
      return this.invalidate();
    }
    /**
     * Schedule a rebuild. A nested timeline passes changes up, as it's
     * built as part of its parent.
     */
    invalidate() {
      if (this.parent) {
        this.parent.invalidate();
      } else if (!this.isDirty) {
        this.isDirty = true;
        queueMicrotask(() => this.flush());
      }
      return this;
    }
    /**
     * Apply pending changes now, so reads straight after a change
     * reflect it.
     */
    flush() {
      this.isDirty && !this.parent && !this.isKilled && this.build();
    }
    adopt(parent) {
      if (this.group) {
        rewind(this.group);
        this.group = void 0;
      }
      this.isDirty = false;
      this.parent = parent;
    }
    build() {
      const prevDuration = this.isWrapped ? this.group.iterationDuration : this.totalDuration;
      this.isDirty = false;
      this.isWrapped = false;
      const prev = this.group;
      let time2 = 0;
      if (prev) {
        this.isRebuilding = true;
        if (this.scrollTimeline) {
          this.detachScroll?.();
          prev.cancel();
        } else {
          time2 = prev.animations.length ? prev.time : 0;
          rewind(prev);
        }
        this.isRebuilding = false;
      }
      const { defaultTransition, onComplete, onUpdate, onRepeat, onReverseComplete, autoplay, scope, ...options } = this.options;
      const playback = {};
      if (scope?.reduceMotion !== void 0) {
        playback.reduceMotion = scope.reduceMotion;
      }
      if (scope?.skipAnimations !== void 0) {
        playback.skipAnimations = scope.skipAnimations;
      }
      Object.assign(playback, options);
      const markers = /* @__PURE__ */ new Map();
      const info = {};
      const prevScope = activeScope.current;
      activeScope.current = this.motionScope;
      let animations;
      try {
        animations = animateSequence(this.toSequence(markers), { defaultTransition, ...playback }, scope, info);
      } finally {
        activeScope.current = prevScope;
      }
      const labels = info.labels;
      let duration = playback.duration ?? info.duration;
      const scale2 = info.duration ? duration / info.duration : 1;
      labels.forEach((time3, name) => labels.set(name, time3 * scale2));
      this.markers = [];
      markers.forEach((marker, name) => {
        marker.time = labels.get(name);
        labels.delete(name);
        duration = Math.max(duration, marker.time);
        this.markers.push(marker);
      });
      this.markers.sort((a, b) => a.time - b.time);
      this.labels = labels;
      this.totalDuration = duration;
      this.clock = this.clockAnimation = void 0;
      if (this.markers.length || this.stopAt !== void 0 || onUpdate || onRepeat) {
        const clock = this.clock = motionValue(0);
        clock.on("change", (t) => clock === this.clock && this.onClock(t));
        animations.unshift(this.clockAnimation = animateSingleValue(clock, [0, duration], {
          ...playback,
          duration,
          ease: "linear"
        }));
      }
      const group = this.group = new GroupAnimationWithThen(animations);
      const { delay = 0, repeat = 0, repeatDelay = 0 } = this.options;
      const [index, position] = inRepeat(this.options, prevDuration, time2);
      if (time2 > delay) {
        time2 = inRepeat(this.options, duration, Math.min(position, duration), index)[1];
      }
      if (this.isDone && time2 < delay + (repeat + 1) * (duration + repeatDelay) - repeatDelay) {
        this.newFinished();
      }
      if (this.scrollTimeline) {
        this.detachScroll = group.attachTimeline(this.scrollTimeline);
      } else {
        group.speed = this.playbackSpeed;
        if (this.isPaused)
          group.pause();
        if (time2)
          group.time = time2;
      }
      this.repeatIndex = this.currentRepeat();
      this.prevTime = time2 || -1;
      this.watch();
    }
    toSequence(markers) {
      return this.entries.map(({ item, at: at2, marker }) => {
        if (marker) {
          markers.set(marker.name, marker);
          return label(marker.name, at2);
        }
        if (item instanceof _Timeline) {
          return { sequence: item.toSequence(markers), at: at2 };
        }
        if (typeof item === "string")
          return label(item, at2);
        if (at2 === void 0)
          return item;
        return Array.isArray(item) ? withAt(item, at2) : { ...item, at: at2 };
      });
    }
    resolve(position) {
      this.flush();
      return typeof position === "number" ? position : calcLabelTime(position, this.labels) ?? this.time;
    }
    /**
     * The repeat the clock is in, from its time across all repeats.
     */
    currentRepeat() {
      return inRepeat(this.options, this.totalDuration, this.clockAnimation?.time ?? 0)[0];
    }
    onClock(time2) {
      let prevTime = this.prevTime;
      this.prevTime = time2;
      if (this.isRebuilding)
        return;
      const { onUpdate, onRepeat, repeatType = "loop" } = this.options;
      onUpdate?.(time2);
      const repeatIndex = this.currentRepeat();
      const step = repeatIndex > this.repeatIndex ? 1 : -1;
      while (repeatIndex !== this.repeatIndex) {
        const isForward = this.speed > 0 === (repeatType === "loop" || !(this.repeatIndex % 2));
        const edge = isForward ? this.totalDuration : 0;
        if (this.cross(prevTime, edge))
          return;
        this.repeatIndex += step;
        onRepeat?.();
        prevTime = repeatType === "loop" ? isForward ? -1 : Infinity : edge;
      }
      this.cross(prevTime, time2);
    }
    /**
     * Fire markers between two playhead times. Returns `true` if it
     * paused.
     */
    cross(from, to) {
      if (from === to)
        return;
      const isForward = to > from;
      const crossed = (t) => isForward ? t > from && t <= to : t < from && t >= to;
      if (this.stopAt !== void 0 && crossed(this.stopAt)) {
        to = this.stopAt;
      }
      const markers = isForward ? this.markers : [...this.markers].reverse();
      for (const marker of markers) {
        if (!crossed(marker.time))
          continue;
        marker.callback?.(isForward ? 1 : -1);
        if (marker.pause)
          return this.pauseAt(marker.time);
      }
      if (this.stopAt !== void 0 && crossed(this.stopAt)) {
        this.pauseAt(this.stopAt);
        this.stopAt = void 0;
        return true;
      }
    }
    /**
     * Pause at a playhead position in the current repeat.
     */
    pauseAt(position) {
      this.pause();
      this.time = inRepeat(this.options, this.totalDuration, position, this.repeatIndex)[1];
      return true;
    }
    watch() {
      const group = this.group;
      group.finished.then(() => {
        if (group !== this.group || this.isDone)
          return;
        this.isDone = true;
        const { onComplete, onReverseComplete } = this.options;
        const callback = this.speed < 0 && onReverseComplete || onComplete;
        const resolve2 = this.resolveFinished;
        callback?.();
        resolve2();
      });
    }
    newFinished() {
      this.isDone = false;
      this.finished = new Promise((resolve2) => {
        this.resolveFinished = resolve2;
      });
      const { scope } = this.options;
      const remove = this.motionScope?.add(() => {
        this.isKilled = true;
        this.stop();
      });
      scope?.animations.push(this);
      this.finished.then(() => {
        remove?.();
        scope && removeItem(scope.animations, this);
      });
    }
  };

  // node_modules/framer-motion/dist/es/animation/animate/index.mjs
  function isSequence(value) {
    return Array.isArray(value) && value.some((item) => Array.isArray(item) || item?.sequence);
  }
  function createScopedAnimate(options = {}) {
    const { scope, reduceMotion, skipAnimations } = options;
    function scopedAnimate(subjectOrSequence, optionsOrKeyframes, options2) {
      const scopeTransition = activeScope.current?.transition;
      const inherited = {};
      if (reduceMotion !== void 0)
        inherited.reduceMotion = reduceMotion;
      if (skipAnimations !== void 0)
        inherited.skipAnimations = skipAnimations;
      let timeline;
      if (isSequence(subjectOrSequence)) {
        const sequenceOptions = {
          ...inherited,
          ...optionsOrKeyframes,
          scope
        };
        if (scopeTransition) {
          sequenceOptions.defaultTransition = {
            ...scopeTransition,
            ...sequenceOptions.defaultTransition
          };
        }
        sequenceOptions.reduceMotion = optionsOrKeyframes?.reduceMotion ?? sequenceOptions.defaultTransition?.reduceMotion ?? reduceMotion;
        timeline = new Timeline(subjectOrSequence, sequenceOptions);
      } else {
        const { onComplete, ...rest } = options2 || {};
        const transition = {
          ...inherited,
          ...scopeTransition,
          ...rest
        };
        const { onUpdate } = rest;
        const segment = typeof subjectOrSequence === "number" || typeof subjectOrSequence === "string" && (typeof optionsOrKeyframes === "string" || Array.isArray(optionsOrKeyframes)) ? [
          onUpdate || (() => {
          }),
          Array.isArray(optionsOrKeyframes) ? optionsOrKeyframes : [subjectOrSequence, optionsOrKeyframes],
          { ...transition, onUpdate: void 0 }
        ] : [subjectOrSequence, optionsOrKeyframes, transition];
        timeline = new Timeline([segment], { ...inherited, onComplete, scope }, animateSubject(subjectOrSequence, optionsOrKeyframes, transition, scope));
      }
      return timeline;
    }
    return scopedAnimate;
  }
  var animate = /* @__PURE__ */ Object.assign(
    /* @__PURE__ */ createScopedAnimate(),
    {
      /**
       * Register an effect so `animate()` can animate the subjects it
       * claims, for instance `animate.addEffect(threeEffect)`. The most
       * recently added effect is tested first. DOM elements are always
       * animated directly.
       */
      addEffect,
      removeEffect
    }
  );

  // node_modules/framer-motion/dist/es/render/dom/viewport/index.mjs
  var thresholds = {
    some: 0,
    all: 1
  };
  function inView(elementOrSelector, onStart, { root, margin: rootMargin, amount = "some" } = {}) {
    const elements = resolveElements(elementOrSelector);
    onStart = bindToScope(onStart);
    const activeIntersections = /* @__PURE__ */ new WeakMap();
    const onIntersectionChange = (entries) => {
      entries.forEach((entry) => {
        const onEnd = activeIntersections.get(entry.target);
        if (entry.isIntersecting === Boolean(onEnd))
          return;
        if (entry.isIntersecting) {
          const newOnEnd = onStart(entry.target, entry);
          if (typeof newOnEnd === "function") {
            activeIntersections.set(entry.target, newOnEnd);
          } else {
            observer.unobserve(entry.target);
          }
        } else if (typeof onEnd === "function") {
          onEnd(entry);
          activeIntersections.delete(entry.target);
        }
      });
    };
    const observer = new IntersectionObserver(onIntersectionChange, {
      root,
      rootMargin,
      threshold: typeof amount === "number" ? amount : thresholds[amount]
    });
    elements.forEach((element) => observer.observe(element));
    return addToScope(() => observer.disconnect());
  }

  // quartz/static-src/custom/index.js
  (function() {
    var FONT_SIZE_KEY = "fontSize";
    var FONT_FAMILY_KEY = "fontFamily";
    var FONT_CACHE_NAME = "homewardbird-fonts-v1";
    var BG_KEY = "bgColor";
    var BG_KEY_HOME = "bgColorHome";
    var BG_KEY_CONTENT = "bgColorContent";
    var FONT_COLOR_KEY = "fontColor";
    var LOCK_KEY = "bgLocked";
    var RECENT_QUOTES_KEY = "homewardbird-recent-quotes";
    var RECENT_QUOTES_LIMIT = 5;
    var LAZY_REV = true ? "?v=d9107df269" : "";
    var _handlerSet = /* @__PURE__ */ new WeakSet();
    var deferredPwaInstall = null;
    window.addEventListener("beforeinstallprompt", function(event) {
      event.preventDefault();
      deferredPwaInstall = event;
      syncPwaInstallButton();
    });
    window.addEventListener("appinstalled", function() {
      deferredPwaInstall = null;
      syncPwaInstallButton();
      showPwaInstallMessage("已安装到桌面。");
    });
    var _bp = "";
    function getBp() {
      if (!_bp) {
        var b = document.body;
        _bp = b && b.getAttribute("data-basepath") || "";
      }
      return _bp;
    }
    var _navHandlers = [];
    var _renderHandlers = [];
    function onNav(fn) {
      if (typeof fn === "function") _navHandlers.push(fn);
    }
    function onRender(fn) {
      if (typeof fn === "function") _renderHandlers.push(fn);
    }
    function _flushHandlers(handlers) {
      for (var i = 0; i < handlers.length; i++) {
        try {
          handlers[i]();
        } catch (e) {
          console.error("[hb] nav handler failed", e);
        }
      }
    }
    document.addEventListener("nav", function() {
      _flushHandlers(_navHandlers);
    });
    document.addEventListener("render", function() {
      _flushHandlers(_renderHandlers);
    });
    window.__hbOnNav = onNav;
    window.__hbOnRender = onRender;
    var _toastTimer = null;
    function createToast(text, link, dur, cls) {
      dur = dur || 2e3;
      cls = cls || "hb-toast";
      var old = document.querySelector("." + cls);
      if (old) old.remove();
      if (_toastTimer) {
        clearTimeout(_toastTimer);
        _toastTimer = null;
      }
      var t = document.createElement("div");
      t.className = cls;
      var base = "position:fixed;bottom:calc(6rem + env(safe-area-inset-bottom,0px));left:50%;transform:translateX(-50%);z-index:10050;background:rgba(255,255,255,0.85);backdrop-filter:blur(16px);border:1px solid rgba(255,255,255,0.3);border-radius:14px;padding:0.85rem 1.5rem;font-size:0.92rem;color:var(--dark);opacity:0;transition:opacity 0.4s ease;pointer-events:none;box-shadow:0 8px 32px rgba(0,0,0,0.12)";
      t.style.cssText = base;
      if (link) {
        t.innerHTML = '<a href="' + link + '" style="color:var(--secondary);font-weight:600;text-decoration:none">' + text + "</a>";
      } else {
        t.textContent = text;
      }
      document.body.appendChild(t);
      requestAnimationFrame(function() {
        t.style.opacity = "1";
      });
      _toastTimer = setTimeout(function() {
        t.style.opacity = "0";
        _toastTimer = setTimeout(function() {
          if (t.parentNode) t.remove();
        }, 400);
      }, dur);
    }
    window.__hbCreateToast = createToast;
    var LUNAR_INFO = [
      19416,
      19168,
      42352,
      21717,
      53856,
      55632,
      91476,
      22176,
      39632,
      21970,
      19168,
      42422,
      42192,
      53840,
      119381,
      46400,
      54944,
      44450,
      38320,
      84343,
      18800,
      42160,
      46261,
      27216,
      27968,
      109396,
      11104,
      38256,
      21234,
      18800,
      25958,
      54432,
      59984,
      28309,
      23248,
      11104,
      100067,
      37600,
      116951,
      51536,
      54432,
      120998,
      46416,
      22176,
      107956,
      9680,
      37584,
      53938,
      43344,
      46423,
      27808,
      46416,
      86869,
      19872,
      42416,
      83315,
      21168,
      43432,
      59728,
      27296,
      44710,
      43856,
      19296,
      43748,
      42352,
      21088,
      62051,
      55632,
      23383,
      22176,
      38608,
      19925,
      19152,
      42192,
      54484,
      53840,
      54616,
      46400,
      46752,
      103846,
      38320,
      18864,
      43380,
      42160,
      45690,
      27216,
      27968,
      44870,
      43872,
      38256,
      19189,
      18800,
      25776,
      29859,
      59984,
      27480,
      23232,
      43872,
      38613,
      37600,
      51552,
      55636,
      54432,
      55888,
      30034,
      22176,
      43959,
      9680,
      37584,
      51893,
      43344,
      46240,
      47780,
      44368,
      21977,
      19360,
      42416,
      86390,
      21168,
      43312,
      31060,
      27296,
      44368,
      23378,
      19296,
      42726,
      42208,
      53856,
      60005,
      54576,
      23200,
      30371,
      38608,
      19195,
      19152,
      42192,
      118966,
      53840,
      54560,
      56645,
      46496,
      22224,
      21938,
      18864,
      42359,
      42160,
      43600,
      111189,
      27936,
      44448,
      84835,
      37744,
      18936,
      18800,
      25776,
      92326,
      59984,
      27424,
      108228,
      43744,
      37600,
      53987,
      51552,
      54615,
      54432,
      55888,
      23893,
      22176,
      42704,
      21972,
      21200,
      43448,
      43344,
      46240,
      46758,
      44368,
      21920,
      43940,
      42416,
      21168,
      45683,
      26928,
      29495,
      27296,
      44368,
      84821,
      19296,
      42352,
      21732,
      53600,
      59752,
      54560,
      55968,
      92838,
      22224,
      19168,
      43476,
      42192,
      53584,
      62034,
      54560
    ];
    function lunarLeapMonth(y) {
      return LUNAR_INFO[y - 1900] & 15;
    }
    function lunarLeapDays(y) {
      if (!lunarLeapMonth(y)) return 0;
      return LUNAR_INFO[y - 1900] & 65536 ? 30 : 29;
    }
    function lunarMonthDays(y, m) {
      return LUNAR_INFO[y - 1900] & 65536 >> m ? 30 : 29;
    }
    function lunarYearDays(y) {
      var sum = 348;
      for (var i = 32768; i > 8; i >>= 1) sum += LUNAR_INFO[y - 1900] & i ? 1 : 0;
      return sum + lunarLeapDays(y);
    }
    function solarToLunar(y, m, d) {
      var offset = Math.floor((Date.UTC(y, m - 1, d) - Date.UTC(1900, 0, 31)) / 864e5);
      var i, temp = 0;
      for (i = 1900; i < 2101 && offset > 0; i++) {
        temp = lunarYearDays(i);
        offset -= temp;
      }
      if (offset < 0) {
        offset += temp;
        i--;
      }
      var year = i;
      var leap = lunarLeapMonth(i);
      var isLeap = false;
      for (i = 1; i < 13 && offset > 0; i++) {
        if (leap > 0 && i === leap + 1 && !isLeap) {
          --i;
          isLeap = true;
          temp = lunarLeapDays(year);
        } else {
          temp = lunarMonthDays(year, i);
        }
        if (isLeap && i === leap + 1) isLeap = false;
        offset -= temp;
      }
      if (offset === 0 && leap > 0 && i === leap + 1) {
        if (isLeap) {
          isLeap = false;
        } else {
          isLeap = true;
          --i;
        }
      }
      if (offset < 0) {
        offset += temp;
        --i;
      }
      return { y: year, m: i, d: offset + 1, leap: isLeap };
    }
    var SOLAR_HOLIDAYS = [
      { key: "holiday:new-year", from: [1, 1], to: [1, 1] },
      { key: "holiday:labour", from: [5, 1], to: [5, 1] },
      { key: "holiday:national-day", from: [10, 1], to: [10, 1] }
    ];
    var SOLAR_TERMS = {
      "term:小寒": [
        [1, 5],
        [1, 6]
      ],
      "term:大寒": [
        [1, 20],
        [1, 21]
      ],
      "term:立春": [
        [2, 3],
        [2, 4],
        [2, 5]
      ],
      "term:雨水": [
        [2, 18],
        [2, 19],
        [2, 20]
      ],
      "term:惊蛰": [
        [3, 5],
        [3, 6]
      ],
      "term:春分": [
        [3, 20],
        [3, 21]
      ],
      "term:清明": [
        [4, 4],
        [4, 5]
      ],
      "term:谷雨": [
        [4, 19],
        [4, 20],
        [4, 21]
      ],
      "term:立夏": [
        [5, 5],
        [5, 6]
      ],
      "term:小满": [
        [5, 20],
        [5, 21],
        [5, 22]
      ],
      "term:芒种": [
        [6, 5],
        [6, 6]
      ],
      "term:夏至": [
        [6, 21],
        [6, 22]
      ],
      "term:小暑": [
        [7, 6],
        [7, 7],
        [7, 8]
      ],
      "term:大暑": [
        [7, 22],
        [7, 23],
        [7, 24]
      ],
      "term:立秋": [
        [8, 7],
        [8, 8]
      ],
      "term:处暑": [
        [8, 22],
        [8, 23],
        [8, 24]
      ],
      "term:白露": [
        [9, 7],
        [9, 8]
      ],
      "term:秋分": [
        [9, 22],
        [9, 23],
        [9, 24]
      ],
      "term:寒露": [
        [10, 8],
        [10, 9]
      ],
      "term:霜降": [
        [10, 23],
        [10, 24]
      ],
      "term:立冬": [
        [11, 7],
        [11, 8]
      ],
      "term:小雪": [
        [11, 22],
        [11, 23]
      ],
      "term:大雪": [
        [12, 6],
        [12, 7],
        [12, 8]
      ],
      "term:冬至": [
        [12, 21],
        [12, 22],
        [12, 23]
      ]
    };
    var LUNAR_HOLIDAYS = [
      { key: "holiday:spring-festival", m: 1, d: 1, span: 3 },
      { key: "holiday:lantern", m: 1, d: 15 },
      { key: "holiday:dragon-boat", m: 5, d: 5 },
      { key: "holiday:qixi", m: 7, d: 7 },
      { key: "holiday:mid-autumn", m: 8, d: 15 },
      { key: "holiday:double-ninth", m: 9, d: 9 },
      { key: "holiday:laba", m: 12, d: 8 }
    ];
    function activeOccasions(date) {
      var y = date.getFullYear(), m = date.getMonth() + 1, d = date.getDate();
      var keys = [];
      for (var i = 0; i < SOLAR_HOLIDAYS.length; i++) {
        var h = SOLAR_HOLIDAYS[i];
        var afterFrom = m > h.from[0] || m === h.from[0] && d >= h.from[1];
        var beforeTo = m < h.to[0] || m === h.to[0] && d <= h.to[1];
        if (afterFrom && beforeTo) keys.push(h.key);
      }
      for (var term in SOLAR_TERMS) {
        var days = SOLAR_TERMS[term];
        for (var j = 0; j < days.length; j++) {
          if (days[j][0] === m && days[j][1] === d) {
            keys.push(term);
            break;
          }
        }
      }
      var lunar = solarToLunar(y, m, d);
      if (!lunar.leap) {
        for (var k = 0; k < LUNAR_HOLIDAYS.length; k++) {
          var lh = LUNAR_HOLIDAYS[k];
          if (lunar.m === lh.m && lunar.d >= lh.d && lunar.d < lh.d + (lh.span || 1)) {
            keys.push(lh.key);
            break;
          }
        }
      }
      var tomorrow = new Date(y, m - 1, d + 1);
      var nl = solarToLunar(tomorrow.getFullYear(), tomorrow.getMonth() + 1, tomorrow.getDate());
      if (nl.m === 1 && nl.d === 1 && !nl.leap) keys.push("holiday:new-year-eve");
      return keys;
    }
    function pickFromPool(pool, rand) {
      return pool[Math.floor(rand() * pool.length)];
    }
    function pickQuote(qs, date, rand, recentlyShown) {
      if (!qs || !qs.length) return null;
      date = date || currentDate();
      rand = rand || Math.random;
      var season = seasonNow(date);
      var occasions = activeOccasions(date);
      var occasionPool = [], seasonPool = [], generalPool = [];
      for (var i = 0; i < qs.length; i++) {
        var q = qs[i];
        var tags = q.tags || [];
        if (!tags.length) {
          generalPool.push(q);
          continue;
        }
        var hitOccasion = false;
        var hasOccasionTag = false;
        for (var j = 0; j < tags.length; j++) {
          if (tags[j].indexOf("holiday:") === 0 || tags[j].indexOf("term:") === 0) {
            hasOccasionTag = true;
            if (occasions.indexOf(tags[j]) !== -1) hitOccasion = true;
          }
        }
        if (hitOccasion) occasionPool.push(q);
        else if (!hasOccasionTag && tags.indexOf(season) !== -1) seasonPool.push(q);
      }
      var eligiblePool = occasionPool.concat(seasonPool, generalPool);
      if (!eligiblePool.length) eligiblePool = qs;
      if (recentlyShown && recentlyShown.length) {
        var unseenPool = eligiblePool.filter(function(q2) {
          return recentlyShown.indexOf(q2.text) === -1;
        });
        if (unseenPool.length) eligiblePool = unseenPool;
      }
      return pickFromPool(eligiblePool, rand);
    }
    function getRecentQuoteTexts() {
      var saved = localStorage.getItem(RECENT_QUOTES_KEY);
      if (!saved) return [];
      var texts;
      try {
        texts = JSON.parse(saved);
      } catch (error) {
        console.warn("Invalid recent quote history; clearing it.", error);
        localStorage.removeItem(RECENT_QUOTES_KEY);
        return [];
      }
      if (!Array.isArray(texts) || texts.some(function(text) {
        return typeof text !== "string";
      })) {
        console.warn("Invalid recent quote history; clearing it.");
        localStorage.removeItem(RECENT_QUOTES_KEY);
        return [];
      }
      return texts.slice(-RECENT_QUOTES_LIMIT);
    }
    function pickDailyQuote(qs, rand) {
      var recent = getRecentQuoteTexts();
      var quote = pickQuote(qs, void 0, rand, recent);
      if (!quote) return null;
      recent.push(quote.text);
      localStorage.setItem(RECENT_QUOTES_KEY, JSON.stringify(recent.slice(-RECENT_QUOTES_LIMIT)));
      return quote;
    }
    window.__quoteApi = {
      pickQuote,
      pickDailyQuote,
      activeOccasions,
      seasonNow,
      solarToLunar
    };
    var _quotesCache = null;
    var _quoteFetching = false;
    function loadDailyQuote() {
      var el = document.getElementById("random-quote");
      if (!el) return;
      if (_quotesCache) {
        var cq = pickDailyQuote(_quotesCache);
        if (cq) {
          el.textContent = "「 " + (cq.text || "") + " 」";
          el.title = cq.source || "";
        }
        return;
      }
      if (_quoteFetching) return;
      _quoteFetching = true;
      try {
        var ctrl = new AbortController();
        var tm = setTimeout(function() {
          ctrl.abort();
        }, 5e3);
        fetch(getBp() + "/quotes.json", { signal: ctrl.signal }).then(function(r) {
          if (!r.ok) throw Error();
          return r.json();
        }).then(function(qs) {
          clearTimeout(tm);
          _quotesCache = qs;
          var q = pickDailyQuote(qs);
          if (!q) throw Error();
          el.textContent = "「 " + (q.text || "") + " 」";
          el.title = q.source || "";
        }).catch(function() {
          el.textContent = "「 欢迎你的到来 」";
        }).finally(function() {
          _quoteFetching = false;
        });
      } catch (e) {
        el.textContent = "「 欢迎你的到来 」";
        _quoteFetching = false;
      }
    }
    function getSlug() {
      return window.location.pathname.replace(/^\/|\/$/g, "") || "index";
    }
    function lazyLoadImages() {
      document.querySelectorAll(".page article img:not([loading])").forEach(function(img) {
        img.setAttribute("loading", "lazy");
        img.setAttribute("decoding", "async");
      });
    }
    function handleNav() {
      lazyLoadImages();
      injectHomeLink();
      injectMobileNavMenu();
      hideNavItem("个人博客");
      initBackToTop();
      setTimeout(function() {
        hideNavItem("个人博客");
      }, 150);
      if (!document.getElementById("hamburger-menu")) {
        rebuildUI();
      } else {
        closeHamburger();
      }
      closeSidebar();
      var tbT = document.querySelector("#top-bar .top-bar-title");
      if (tbT) tbT.textContent = document.title || "羽栖";
      restoreLock();
      applyAutoBg(getSlug());
      loadDailyQuote();
    }
    onNav(handleNav);
    function showToast(text, link, dur) {
      dur = dur || 5e3;
      createToast(text, link, dur, "toast-notification");
      var t = document.querySelector(".toast-notification:last-child");
      if (t) {
        t.style.maxWidth = "90vw";
        t.style.transform = "translateX(-50%) translateY(16px)";
        t.style.cursor = "default";
        t.style.display = "flex";
        t.style.alignItems = "center";
        t.style.gap = "0.8rem";
        var btn = document.createElement("button");
        btn.textContent = "×";
        btn.style.cssText = "background:none;border:none;font-size:1.2rem;cursor:pointer;opacity:0.5;padding:0;line-height:1;flex-shrink:0";
        btn.onclick = function() {
          t.remove();
        };
        if (!link) {
          var sp = t.querySelector("span") || t;
          sp.after(btn);
        }
        requestAnimationFrame(function() {
          t.style.transform = "translateX(-50%) translateY(0)";
        });
      }
    }
    window.__hbToast = showToast;
    function setFontSize(sz) {
      var sizes = { small: "14px", medium: "16px", large: "19px" };
      document.documentElement.style.fontSize = sizes[sz] || "16px";
      localStorage.setItem(FONT_SIZE_KEY, sz);
      document.querySelectorAll(".hb-font-btn").forEach(function(b) {
        b.classList.toggle("active", b.dataset.sz === sz);
      });
    }
    function restoreFontSize() {
      var s = localStorage.getItem(FONT_SIZE_KEY);
      if (s) setFontSize(s);
    }
    var fontOptions = [
      // bytes：静态字体的实际文件字节数。content-length 会被 Service Worker
      // 转发时剥离，作为进度百分比的分母兜底；替换字体文件后需同步更新。
      { id: "lxgw", label: "落霞文楷", file: "/fonts/lxgwwenkai-regular.ttf", bytes: 25575676 },
      { id: "noto", label: "思源黑体", file: "/fonts/noto-sans-sc-variable.ttf", bytes: 17773248 }
    ];
    function fontFileUrl(option) {
      return getBp() + option.file;
    }
    function fontButtonState(id, state, detail) {
      var button = document.querySelector('.hb-font-manager-btn[data-font="' + id + '"]');
      var progress2 = document.querySelector('.hb-font-progress[data-font="' + id + '"]');
      var status = document.querySelector('.hb-font-status[data-font="' + id + '"]');
      if (!button || !progress2 || !status) return;
      button.disabled = state === "downloading";
      button.classList.toggle("ready", state === "ready");
      button.classList.toggle("active", state === "applied");
      button.textContent = state === "downloading" ? "下载中..." : state === "ready" ? "应用" : state === "applied" ? "取消应用" : "下载";
      progress2.value = detail || (state === "ready" || state === "applied" ? 100 : 0);
      progress2.hidden = state !== "downloading";
      status.textContent = state === "downloading" ? Math.round(detail || 0) + "%" : state === "ready" ? "已下载，请再次点击应用" : state === "applied" ? "当前使用中" : "未下载";
    }
    async function fontIsCached(option) {
      if (!window.caches) return false;
      var cache = await caches.open(FONT_CACHE_NAME);
      return !!await cache.match(fontFileUrl(option));
    }
    async function downloadFont(option) {
      var url = fontFileUrl(option);
      var response = await fetch(url, { cache: "no-cache" });
      if (!response.ok) throw new Error("font download failed");
      var total = parseInt(response.headers.get("content-length") || "0", 10) || option.bytes || 0;
      var received = 0;
      var reader = response.body && response.body.getReader();
      var chunks = [];
      var lastShownPct = -1;
      var lastShownAt = 0;
      if (reader) {
        while (true) {
          var part = await reader.read();
          if (part.done) break;
          chunks.push(part.value);
          received += part.value.length;
          var pct = total ? Math.min(99, received / total * 100) : 0;
          var now2 = Date.now();
          if (pct - lastShownPct >= 1 || now2 - lastShownAt >= 200) {
            lastShownPct = pct;
            lastShownAt = now2;
            fontButtonState(option.id, "downloading", pct);
          }
        }
      } else {
        chunks.push(new Uint8Array(await response.arrayBuffer()));
        received = chunks[0].length;
        fontButtonState(option.id, "downloading", 100);
      }
      var cache = await caches.open(FONT_CACHE_NAME);
      await cache.put(
        url,
        new Response(new Blob(chunks, { type: "font/ttf" }), {
          headers: { "Content-Type": "font/ttf" }
        })
      );
    }
    async function applyFont(option) {
      var family = "HB-" + option.id;
      var cache = await caches.open(FONT_CACHE_NAME);
      var cachedResponse = await cache.match(fontFileUrl(option));
      if (!cachedResponse) throw new Error("font is not cached");
      var face = new FontFace(family, await cachedResponse.arrayBuffer());
      await face.load();
      document.fonts.add(face);
      document.documentElement.setAttribute("data-font-family", option.id);
      document.documentElement.style.setProperty("--hb-selected-font", '"' + family + '"', "important");
      localStorage.setItem(FONT_FAMILY_KEY, option.id);
      Promise.all(
        fontOptions.map(function(item) {
          return fontIsCached(item).then(function(cached) {
            fontButtonState(item.id, item.id === option.id ? "applied" : cached ? "ready" : "idle");
          });
        })
      );
    }
    function unapplyFont() {
      document.documentElement.removeAttribute("data-font-family");
      document.documentElement.style.removeProperty("--hb-selected-font");
      localStorage.removeItem(FONT_FAMILY_KEY);
      document.fonts.forEach(function(face) {
        if (face.family && face.family.indexOf("HB-") === 0) document.fonts.delete(face);
      });
      Promise.all(
        fontOptions.map(function(item) {
          return fontIsCached(item).then(function(cached) {
            fontButtonState(item.id, cached ? "ready" : "idle");
          });
        })
      );
    }
    function initFontManager() {
      fontOptions.forEach(function(option2) {
        fontIsCached(option2).then(function(cached) {
          fontButtonState(option2.id, cached ? "ready" : "idle");
        });
      });
      var saved = localStorage.getItem(FONT_FAMILY_KEY);
      if (saved) {
        var option = fontOptions.find(function(item) {
          return item.id === saved;
        });
        if (option) fontIsCached(option).then(function(cached) {
          if (cached) applyFont(option).catch(function() {
          });
        });
      }
    }
    function isDark() {
      return document.documentElement.getAttribute("data-theme") === "dark" || document.documentElement.getAttribute("saved-theme") === "dark";
    }
    function currentBgOpts() {
      return isDark() ? [
        { id: "dark", label: "深灰" },
        { id: "black", label: "纯黑" }
      ] : [
        { id: "white", label: "纯白" },
        { id: "cream", label: "米白" },
        { id: "gray", label: "浅灰" },
        { id: "blue", label: "雾蓝" }
      ];
    }
    function isHomeSlug(slug) {
      return !slug || slug === "index" || slug === "index.html";
    }
    function bgKeyFor(scope) {
      return scope === "home" ? BG_KEY_HOME : BG_KEY_CONTENT;
    }
    function currentBgScope() {
      return isHomeSlug(getSlug()) ? "home" : "content";
    }
    function bgDefault(scope) {
      if (isDark()) return "dark";
      return scope === "home" ? "white" : "cream";
    }
    function applyBgVisual(id) {
      document.body.dataset.bgColor = id;
      var ov = document.getElementById("bg-overlay");
      if (!ov) return;
      var colors = {
        white: "rgba(250,248,248,0.95)",
        cream: "rgba(252,244,230,0.95)",
        gray: "rgba(200,200,200,0.95)",
        dark: "rgba(30,30,32,0.95)",
        black: "rgba(10,10,10,0.98)",
        blue: "rgba(210,225,240,0.95)"
      };
      ov.style.background = colors[id] || "";
    }
    function syncBgActive() {
      var opts = currentBgOpts();
      document.querySelectorAll(".hb-bg-btn").forEach(function(b) {
        var scope = b.dataset.bgScope || "content";
        var saved = localStorage.getItem(bgKeyFor(scope));
        var valid = opts.some(function(o) {
          return o.id === saved;
        });
        var active = valid ? saved : bgDefault(scope);
        b.classList.toggle("active", b.dataset.bg === active);
      });
    }
    function bindBgButton(b) {
      if (b.dataset.bgBound === "1") return;
      b.dataset.bgBound = "1";
      b.addEventListener("click", function() {
        var scope = this.dataset.bgScope || "content";
        localStorage.setItem(bgKeyFor(scope), this.dataset.bg);
        if (scope === currentBgScope()) applyBgVisual(this.dataset.bg);
        syncBgActive();
      });
    }
    function setBg(id, persist, scope) {
      scope = scope || currentBgScope();
      if (persist !== false) localStorage.setItem(bgKeyFor(scope), id);
      if (scope === currentBgScope()) applyBgVisual(id);
      syncBgActive();
    }
    function restoreBg() {
      var scope = currentBgScope();
      var saved = localStorage.getItem(bgKeyFor(scope));
      var ids = currentBgOpts().map(function(o) {
        return o.id;
      });
      if (saved && ids.indexOf(saved) !== -1) setBg(saved, false, scope);
      else setBg(bgDefault(scope), false, scope);
    }
    function applyAutoBg(slug) {
      var scope = isHomeSlug(slug) ? "home" : "content";
      var saved = localStorage.getItem(bgKeyFor(scope));
      var ids = currentBgOpts().map(function(o) {
        return o.id;
      });
      if (!saved || ids.indexOf(saved) === -1) saved = bgDefault(scope);
      applyBgVisual(saved);
      syncBgActive();
    }
    var fontColorOpts = [
      { id: "auto", label: "自动" },
      { id: "dark", label: "深色" },
      { id: "light", label: "浅色" },
      { id: "gray", label: "灰色" },
      { id: "sepia", label: "复古" },
      { id: "blue", label: "蓝调" }
    ];
    function getFontColorOpts() {
      var dark = isDark();
      return fontColorOpts.filter(function(o) {
        if (o.id === "dark" && dark) return false;
        if (o.id === "light" && !dark) return false;
        if (o.id === "gray" && dark) return false;
        return true;
      });
    }
    function setFontColor(id) {
      var body = document.body;
      body.removeAttribute("data-font-dark");
      body.removeAttribute("data-font-light");
      body.removeAttribute("data-font-gray");
      body.removeAttribute("data-font-sepia");
      body.removeAttribute("data-font-blue");
      body.removeAttribute("data-bg-light");
      body.removeAttribute("data-bg-dark");
      if (id === "auto") {
        var dark = isDark();
        body.setAttribute("data-bg-" + (dark ? "dark" : "light"), "true");
      } else {
        body.setAttribute("data-font-" + id, "true");
      }
      localStorage.setItem(FONT_COLOR_KEY, id);
      document.querySelectorAll(".hb-fc-btn").forEach(function(b) {
        b.classList.toggle("active", b.dataset.fc === id);
      });
    }
    function restoreFontColor() {
      var s = localStorage.getItem(FONT_COLOR_KEY);
      if (s && s !== "reading") setFontColor(s);
      else setFontColor("auto");
    }
    function toggleLock() {
      var locked = localStorage.getItem(LOCK_KEY) === "true";
      locked = !locked;
      localStorage.setItem(LOCK_KEY, locked ? "true" : "false");
      document.querySelectorAll(".hb-lock-btn").forEach(function(b) {
        b.classList.toggle("locked", locked);
      });
    }
    function restoreLock() {
      var locked = localStorage.getItem(LOCK_KEY) === "true";
      document.querySelectorAll(".hb-lock-btn").forEach(function(b) {
        b.classList.toggle("locked", locked);
      });
    }
    var _themeColors = { light: "#faf8f8", dark: "#161618" };
    function syncThemeColor() {
      var m = document.querySelector('meta[name="theme-color"]');
      if (!m) {
        m = document.createElement("meta");
        m.setAttribute("name", "theme-color");
        document.head.appendChild(m);
      }
      m.setAttribute("content", isDark() ? _themeColors.dark : _themeColors.light);
    }
    function debugSeason() {
      var m = /[?&]season=(spring|summer|autumn|winter)/.exec(window.location.search);
      return m ? m[1] : null;
    }
    function debugDate() {
      var m = /[?&]date=(\d{4})-(\d{1,2})-(\d{1,2})/.exec(window.location.search);
      if (!m) return null;
      var d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
      return isNaN(d.getTime()) ? null : d;
    }
    function currentDate() {
      return debugDate() || /* @__PURE__ */ new Date();
    }
    function seasonNow(date) {
      var forced = debugSeason();
      if (forced) return forced;
      var d = date || currentDate();
      var md = (d.getMonth() + 1) * 100 + d.getDate();
      if (md >= 1107 || md < 204) return "winter";
      if (md < 505) return "spring";
      if (md < 807) return "summer";
      return "autumn";
    }
    function rebuildUI() {
      var bar = document.getElementById("top-bar");
      if (!bar) return;
      var tbt = bar.querySelector(".top-bar-title");
      if (tbt) tbt.textContent = document.title || "羽栖";
      if (!document.getElementById("hamburger-menu")) {
        var menu = document.createElement("div");
        menu.id = "hamburger-menu";
        menu.innerHTML = buildMenuHTML();
        menu.addEventListener("click", function(e) {
          e.stopPropagation();
        });
        document.body.appendChild(menu);
        var backdrop = document.createElement("div");
        backdrop.id = "hamburger-backdrop";
        document.body.appendChild(backdrop);
      }
      if (!document.getElementById("sidebar-backdrop")) {
        var sidebarBackdrop = document.createElement("div");
        sidebarBackdrop.id = "sidebar-backdrop";
        sidebarBackdrop.setAttribute("aria-hidden", "true");
        document.body.appendChild(sidebarBackdrop);
      }
      attachHandlers();
    }
    function buildMenuHTML() {
      var fHtml = [
        { sz: "small", l: "A⁻" },
        { sz: "medium", l: "A" },
        { sz: "large", l: "A⁺" }
      ].map(function(b) {
        return '<button class="hb-font-btn" data-sz="' + b.sz + '">' + b.l + "</button>";
      }).join("");
      var fcHtml = getFontColorOpts().map(function(o) {
        return '<button class="hb-fc-btn" data-fc="' + o.id + '">' + o.label + "</button>";
      }).join("");
      function bgButtons(scope) {
        return currentBgOpts().map(function(o) {
          return '<button class="hb-bg-btn" data-bg="' + o.id + '" data-bg-scope="' + scope + '">' + o.label + "</button>";
        }).join("");
      }
      var bgHtmlHome = bgButtons("home");
      var bgHtmlContent = bgButtons("content");
      return [
        '<div class="hb-header">',
        '<div class="hb-title">设置</div>',
        '<button id="hamburger-close-btn" class="hb-close-btn" type="button" aria-label="关闭菜单">✕</button>',
        "</div>",
        '<div class="hb-section hb-install-section">',
        '<div class="hb-install-card">',
        '<img class="hb-install-icon" src="' + getBp() + '/static/pwa-icon-192-v19.png" alt="" aria-hidden="true">',
        '<div class="hb-install-copy"><strong>羽栖</strong><span>安装到桌面</span></div>',
        '<button id="pwa-install-btn" class="hb-install-btn" type="button">安装</button>',
        "</div>",
        '<div id="pwa-install-help" class="hb-install-help" role="status" aria-live="polite" hidden></div>',
        "</div>",
        '<div class="hb-section"><div class="hb-title">🔅 外观</div>',
        '<div class="hb-sub">字体大小</div><div class="hb-row">',
        fHtml,
        "</div>",
        '<div class="hb-sub">文字颜色</div><div class="hb-row hb-fc-row">',
        fcHtml,
        "</div>",
        '<div class="hb-sub">主页背景</div><div class="hb-row hb-bg-row" data-bg-scope="home">',
        bgHtmlHome,
        "</div>",
        '<div class="hb-sub">阅读页背景</div><div class="hb-row hb-bg-row" data-bg-scope="content">',
        bgHtmlContent,
        "</div>",
        '<div class="hb-inline-row">',
        '<button class="hb-lock-btn" title="锁定背景不变">🔒 锁定</button>',
        "</div>",
        "</div>",
        '<div class="hb-section hb-font-manager"><button class="hb-title hb-font-manager-toggle" type="button" aria-expanded="false">字体管理<span aria-hidden="true">⌄</span></button>',
        '<div class="hb-font-manager-list" hidden>',
        fontOptions.map(function(o) {
          return '<div class="hb-font-item"><div><strong>' + o.label + '</strong><span class="hb-font-status" data-font="' + o.id + '">未下载</span></div><button class="hb-font-manager-btn" type="button" data-font="' + o.id + '">下载</button><progress class="hb-font-progress" data-font="' + o.id + '" max="100" value="0" hidden></progress></div>';
        }).join(""),
        "</div></div>"
      ].join("");
    }
    function attachHandlers() {
      var sidebar = document.querySelector(".left.sidebar");
      if (sidebar) {
        var sidebarCloseBtn = sidebar.querySelector("#sidebar-close-btn");
        if (!sidebarCloseBtn) {
          sidebarCloseBtn = document.createElement("button");
          sidebarCloseBtn.id = "sidebar-close-btn";
          sidebarCloseBtn.type = "button";
          sidebarCloseBtn.className = "sidebar-close-btn";
          sidebarCloseBtn.setAttribute("aria-label", "关闭导航");
          sidebarCloseBtn.textContent = "✕";
          sidebar.insertBefore(sidebarCloseBtn, sidebar.firstChild);
        }
        if (!_handlerSet.has(sidebarCloseBtn)) {
          _handlerSet.add(sidebarCloseBtn);
          sidebarCloseBtn.addEventListener("click", function(e) {
            e.stopPropagation();
            closeSidebar();
          });
        }
      }
      var sidebarBackdrop = document.getElementById("sidebar-backdrop");
      if (sidebarBackdrop && !_handlerSet.has(sidebarBackdrop)) {
        _handlerSet.add(sidebarBackdrop);
        sidebarBackdrop.addEventListener("click", function() {
          closeSidebar();
        });
      }
      document.querySelectorAll(".hb-font-btn").forEach(function(b) {
        b.addEventListener("click", function() {
          setFontSize(this.dataset.sz);
        });
      });
      document.querySelectorAll(".hb-fc-btn").forEach(function(b) {
        b.addEventListener("click", function() {
          setFontColor(this.dataset.fc);
        });
      });
      document.querySelectorAll(".hb-bg-btn").forEach(bindBgButton);
      document.querySelectorAll(".hb-lock-btn").forEach(function(b) {
        b.addEventListener("click", toggleLock);
      });
      var fontToggle = document.querySelector(".hb-font-manager-toggle");
      var fontList = document.querySelector(".hb-font-manager-list");
      if (fontToggle && fontList && !_handlerSet.has(fontToggle)) {
        _handlerSet.add(fontToggle);
        fontToggle.addEventListener("click", function() {
          var expanded = fontToggle.getAttribute("aria-expanded") === "true";
          fontToggle.setAttribute("aria-expanded", expanded ? "false" : "true");
          fontList.hidden = expanded;
        });
      }
      document.querySelectorAll(".hb-font-manager-btn").forEach(function(button) {
        if (_handlerSet.has(button)) return;
        _handlerSet.add(button);
        button.addEventListener("click", async function() {
          var option = fontOptions.find(function(item) {
            return item.id === button.dataset.font;
          });
          if (!option) return;
          if (document.documentElement.getAttribute("data-font-family") === option.id) {
            unapplyFont();
            return;
          }
          var cached = await fontIsCached(option);
          if (!cached) {
            fontButtonState(option.id, "downloading", 0);
            try {
              await downloadFont(option);
              fontButtonState(option.id, "ready");
            } catch (e) {
              fontButtonState(option.id, "idle");
              showToast("字体下载失败，请稍后重试");
            }
            return;
          }
          try {
            await applyFont(option);
          } catch (e) {
            showToast("字体应用失败，请刷新后重试");
          }
        });
      });
      var pwaInstallButton = document.getElementById("pwa-install-btn");
      if (pwaInstallButton && !_handlerSet.has(pwaInstallButton)) {
        _handlerSet.add(pwaInstallButton);
        pwaInstallButton.addEventListener("click", installPwa);
      }
      syncPwaInstallButton();
      var closeBtn = document.getElementById("hamburger-close-btn");
      if (closeBtn && !_handlerSet.has(closeBtn)) {
        _handlerSet.add(closeBtn);
        closeBtn.addEventListener("click", function(e) {
          e.stopPropagation();
          closeHamburger();
        });
      }
      ;
      [
        [
          "#nav-toggle-btn",
          "click",
          function(e) {
            e.stopPropagation();
            toggleSidebar();
          }
        ],
        [
          "#tb-search-btn",
          "click",
          function() {
            var b = document.querySelector(".search-button");
            if (b) b.click();
          }
        ],
        [
          "#tb-theme-btn",
          "click",
          function() {
            var b = document.querySelector("button.darkmode");
            if (!b) return;
            var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
            if (!document.startViewTransition || reduce) {
              b.click();
              return;
            }
            var r = this.getBoundingClientRect();
            var x = r.left + r.width / 2;
            var y = r.top + r.height / 2;
            var endR = Math.hypot(
              Math.max(x, window.innerWidth - x),
              Math.max(y, window.innerHeight - y)
            );
            var vt = document.startViewTransition(function() {
              b.click();
            });
            vt.ready.then(function() {
              document.documentElement.animate(
                {
                  clipPath: [
                    "circle(0px at " + x + "px " + y + "px)",
                    "circle(" + endR + "px at " + x + "px " + y + "px)"
                  ]
                },
                {
                  duration: 480,
                  easing: "cubic-bezier(.4,0,.2,1)",
                  pseudoElement: "::view-transition-new(root)"
                }
              );
            });
          }
        ]
      ].forEach(function(a) {
        var el = document.querySelector(a[0]);
        if (el && !_handlerSet.has(el)) {
          _handlerSet.add(el);
          el.addEventListener(a[1], a[2]);
        }
      });
    }
    function syncPwaInstallButton() {
      var button = document.getElementById("pwa-install-btn");
      if (!button) return;
      var installed = window.matchMedia && window.matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
      button.disabled = !!installed;
      button.textContent = installed ? "已安装" : deferredPwaInstall ? "安装" : "查看方法";
    }
    function showPwaInstallMessage(message) {
      var help = document.getElementById("pwa-install-help");
      if (!help) return;
      help.textContent = message;
      help.hidden = false;
    }
    function installPwa() {
      if (deferredPwaInstall) {
        var promptEvent = deferredPwaInstall;
        deferredPwaInstall = null;
        syncPwaInstallButton();
        promptEvent.prompt();
        promptEvent.userChoice.then(function(choice) {
          if (choice.outcome === "accepted") showPwaInstallMessage("已开始安装，可从桌面打开。");
          else showPwaInstallMessage("安装已取消；需要时可再次点击地址栏的安装图标。");
        });
        return;
      }
      var ua = navigator.userAgent || "";
      var isIOS = /iPhone|iPad|iPod/i.test(ua) || navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1;
      if (isIOS) {
        showPwaInstallMessage("Safari 中点分享按钮，再选“添加到主屏幕”。");
      } else if (/Android/i.test(ua)) {
        showPwaInstallMessage("浏览器菜单 ⋮ →“安装应用”或“添加到主屏幕”。");
      } else if (/Macintosh|Mac OS X/i.test(ua) && /Safari/i.test(ua) && !/Chrome|CriOS|Edg/i.test(ua)) {
        showPwaInstallMessage("Safari 菜单栏中选“文件”→“添加到程序坞”。");
      } else if (/Firefox/i.test(ua)) {
        showPwaInstallMessage("此浏览器不支持安装为应用；可用 Chrome 或 Edge 打开后安装。");
      } else {
        showPwaInstallMessage(
          "Chrome：点地址栏安装图标或在菜单中选“安装页面为应用”；Edge：菜单 →“应用”→“将此网站安装为应用”。"
        );
      }
    }
    var _hbDelegateBound = false;
    function bindHamburgerDelegate() {
      if (_hbDelegateBound) return;
      _hbDelegateBound = true;
      document.addEventListener("click", function(e) {
        var btn = e.target && e.target.closest ? e.target.closest("#hamburger-btn") : null;
        if (btn) {
          e.stopPropagation();
          toggleHamburger();
          return;
        }
        var menu = document.getElementById("hamburger-menu");
        var bar = document.getElementById("top-bar");
        if (menu && menu.classList.contains("open")) {
          var inMenu = e.target && menu.contains(e.target);
          var inBar = e.target && bar && bar.contains(e.target);
          if (!inMenu && !inBar) closeHamburger();
        }
      });
    }
    function isMobileUI() {
      return window.matchMedia && window.matchMedia("(max-width: 800px)").matches;
    }
    var _hbLastFocus = null;
    function saveFocus() {
      var a = document.activeElement;
      _hbLastFocus = a && a !== document.body ? a : null;
    }
    function restoreFocus() {
      if (_hbLastFocus && document.contains(_hbLastFocus)) {
        try {
          _hbLastFocus.focus();
        } catch (e) {
        }
      }
      _hbLastFocus = null;
    }
    function focusPanel(panel) {
      if (!panel) return;
      var first = panel.querySelector('button, [href], input, [tabindex]:not([tabindex="-1"])');
      if (first) {
        try {
          first.focus();
        } catch (e) {
        }
      }
    }
    var _navToggleSVG = {
      menu: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><line x1="3" y1="6" x2="15" y2="6"></line><line x1="3" y1="12" x2="21" y2="12"></line><line x1="3" y1="18" x2="15" y2="18"></line></svg>',
      close: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>'
    };
    function setNavToggleIcon(open) {
      var btn = document.getElementById("nav-toggle-btn");
      if (!btn) return;
      btn.classList.toggle("is-open", !!open);
      btn.innerHTML = open ? _navToggleSVG.close : _navToggleSVG.menu;
      btn.setAttribute("aria-label", open ? "关闭导航" : "导航");
    }
    function syncNavToggleIcon() {
      if (!isMobileUI()) return;
      var sidebar = document.querySelector(".left.sidebar");
      var open = !!(sidebar && sidebar.classList.contains("open"));
      setNavToggleIcon(open);
    }
    function setSidebarBackdrop(open) {
      var bd = document.getElementById("sidebar-backdrop");
      if (!bd) return;
      bd.classList.toggle("open", !!open);
      bd.setAttribute("aria-hidden", open ? "false" : "true");
    }
    function toggleMobileExplorer(forceOpen) {
      var exp = document.querySelector(".explorer");
      var sidebar = document.querySelector(".left.sidebar");
      if (!exp) return false;
      var open = typeof forceOpen === "boolean" ? forceOpen : !sidebar.classList.contains("open");
      var content = exp.querySelector(".explorer-content");
      if (open) {
        exp.classList.remove("collapsed");
        exp.setAttribute("aria-expanded", "true");
        if (content) {
          content.setAttribute("role", "dialog");
          content.setAttribute("aria-modal", "true");
        }
        if (sidebar) sidebar.classList.add("open");
        document.documentElement.classList.add("mobile-no-scroll");
        saveFocus();
        focusPanel(content || exp);
      } else {
        exp.classList.add("collapsed");
        exp.setAttribute("aria-expanded", "false");
        if (content) {
          content.removeAttribute("role");
          content.removeAttribute("aria-modal");
        }
        if (sidebar) sidebar.classList.remove("open");
        document.documentElement.classList.remove("mobile-no-scroll");
        restoreFocus();
      }
      setNavToggleIcon(open);
      setSidebarBackdrop(open);
      updateScrollLock();
      return true;
    }
    function toggleMobileDrawer(forceOpen) {
      var s = document.querySelector(".left.sidebar");
      if (!s) return;
      var open = typeof forceOpen === "boolean" ? forceOpen : !s.classList.contains("open");
      s.classList.toggle("open", open);
      setNavToggleIcon(open);
      setSidebarBackdrop(open);
      document.documentElement.classList.toggle("mobile-no-scroll", open);
      if (open) {
        saveFocus();
        focusPanel(s.querySelector(".mobile-drawer-head") || s);
      } else {
        restoreFocus();
      }
      updateScrollLock();
    }
    function toggleHamburger() {
      var m = document.getElementById("hamburger-menu");
      if (!m) return;
      var open = m.classList.toggle("open");
      var btn = document.querySelector("#hamburger-btn");
      if (btn) btn.setAttribute("aria-expanded", open ? "true" : "false");
      var bd = document.getElementById("hamburger-backdrop");
      if (bd) bd.classList.toggle("open", open);
      if (open) {
        saveFocus();
        focusPanel(m);
        refreshFcButtons();
        refreshBgButtons();
      } else {
        restoreFocus();
      }
      updateScrollLock();
    }
    var _fcButtonsKey = null;
    function refreshFcButtons() {
      var row = document.querySelector(".hb-fc-row");
      if (!row) return;
      var opts = getFontColorOpts();
      var key = opts.map(function(o) {
        return o.id;
      }).join(",");
      if (_fcButtonsKey === key) {
        var fc = localStorage.getItem(FONT_COLOR_KEY);
        row.querySelectorAll(".hb-fc-btn").forEach(function(b) {
          b.classList.toggle("active", b.dataset.fc === fc);
        });
        return;
      }
      _fcButtonsKey = key;
      row.innerHTML = opts.map(function(o) {
        return '<button class="hb-fc-btn" data-fc="' + o.id + '">' + o.label + "</button>";
      }).join("");
      row.querySelectorAll(".hb-fc-btn").forEach(function(b) {
        b.addEventListener("click", function() {
          setFontColor(this.dataset.fc);
        });
      });
      var fc = localStorage.getItem(FONT_COLOR_KEY);
      if (fc)
        row.querySelectorAll(".hb-fc-btn").forEach(function(b) {
          b.classList.toggle("active", b.dataset.fc === fc);
        });
    }
    var _bgButtonsKey = null;
    function refreshBgButtons() {
      var rows = document.querySelectorAll(".hb-bg-row");
      if (!rows.length) return;
      var opts = currentBgOpts();
      var key = opts.map(function(o) {
        return o.id;
      }).join(",");
      if (_bgButtonsKey !== key) {
        _bgButtonsKey = key;
        rows.forEach(function(row) {
          var scope = row.dataset.bgScope || "content";
          row.innerHTML = opts.map(function(o) {
            return '<button class="hb-bg-btn" data-bg="' + o.id + '" data-bg-scope="' + scope + '">' + o.label + "</button>";
          }).join("");
        });
      }
      document.querySelectorAll(".hb-bg-btn").forEach(bindBgButton);
      syncBgActive();
    }
    function closeHamburger() {
      var m = document.getElementById("hamburger-menu");
      if (m) m.classList.remove("open");
      var bd = document.getElementById("hamburger-backdrop");
      if (bd) bd.classList.remove("open");
      var btn = document.querySelector("#hamburger-btn");
      if (btn) btn.setAttribute("aria-expanded", "false");
      restoreFocus();
      updateScrollLock();
    }
    function updateScrollLock() {
      var sidebarOpen = document.querySelector(".left.sidebar")?.classList.contains("open");
      var menuOpen = document.getElementById("hamburger-menu")?.classList.contains("open");
      var locked = sidebarOpen || menuOpen;
      document.body.style.overflow = locked ? "hidden" : "";
      document.documentElement.style.overflow = locked ? "hidden" : "";
    }
    function injectHomeLink() {
      var s = document.querySelector(".left.sidebar");
      if (!s || s.querySelector(".home-link")) return;
      var a = document.createElement("a");
      a.className = "home-link";
      a.href = getBp() + "/";
      a.textContent = "羽栖";
      s.insertBefore(a, s.firstChild);
    }
    function injectMobileNavMenu() {
      var s = document.querySelector(".left.sidebar");
      if (!s || s.querySelector(".mobile-drawer-head")) return;
      var bp = getBp();
      var head = document.createElement("div");
      head.className = "mobile-drawer-head";
      head.innerHTML = '<a class="mobile-drawer-brand" data-nav="home" href="' + bp + '/">羽栖</a>';
      var exp = s.querySelector(".explorer");
      if (exp) {
        s.insertBefore(head, exp);
      } else {
        var items = [
          ["/计算机入门指南", "计算机专栏", "cs"],
          ["/随笔", "随笔", "essay"],
          ["/杂谈", "杂谈", "misc"],
          ["/留言", "留言", "guest"],
          ["/关于", "关于", "about"]
        ];
        var nav = document.createElement("nav");
        nav.className = "mobile-nav-menu";
        nav.setAttribute("aria-label", "主导航");
        nav.innerHTML = items.map(function(it) {
          return '<a href="' + bp + it[0] + '" data-nav="' + it[2] + '">' + it[1] + "</a>";
        }).join("");
        s.appendChild(head);
        s.appendChild(nav);
      }
    }
    function hideNavItem(name) {
      document.querySelectorAll(".left.sidebar .explorer .tree-item-self").forEach(function(el) {
        var t = el.matches(".nav-file-title, .folder-title") ? el : el.querySelector(".nav-file-title, .folder-title");
        if (t && t.textContent.trim() === name) {
          var li = el.closest("li");
          if (li) li.style.display = "none";
        }
      });
    }
    function toggleSidebar() {
      var s = document.querySelector(".left.sidebar");
      if (!s) return;
      if (isMobileUI()) {
        toggleMobileDrawer();
        return;
      }
      var tb = document.querySelector(".explorer .desktop-explorer");
      if (tb) tb.click();
    }
    function initMobilePanel() {
      if (!isMobileUI()) return;
      setNavToggleIcon(false);
      var exp = document.querySelector(".explorer");
      if (exp) {
        exp.classList.add("collapsed");
        exp.setAttribute("aria-expanded", "false");
      }
      var sidebar = document.querySelector(".left.sidebar");
      if (sidebar) sidebar.classList.remove("open");
      setSidebarBackdrop(false);
      updateScrollLock();
    }
    function closeSidebar() {
      var s = document.querySelector(".left.sidebar");
      var exp = document.querySelector(".explorer");
      if (isMobileUI()) {
        if (exp) {
          exp.classList.add("collapsed");
          exp.setAttribute("aria-expanded", "false");
          var content = exp.querySelector(".explorer-content");
          if (content) {
            content.removeAttribute("role");
            content.removeAttribute("aria-modal");
          }
        }
        if (s) s.classList.remove("open");
        document.documentElement.classList.remove("mobile-no-scroll");
        setSidebarBackdrop(false);
        restoreFocus();
        setNavToggleIcon(false);
        updateScrollLock();
        return;
      }
      if (s) s.classList.remove("open");
      setSidebarBackdrop(false);
      syncNavToggleIcon();
      updateScrollLock();
    }
    document.addEventListener("keydown", function(e) {
      if (e.key !== "Escape") return;
      var menu = document.getElementById("hamburger-menu");
      var menuOpen = menu && menu.classList.contains("open");
      var explorerOpen = isMobileUI() && document.querySelector(".explorer") && !document.querySelector(".explorer").classList.contains("collapsed");
      if (menuOpen) {
        closeHamburger();
        return;
      }
      if (explorerOpen) {
        toggleMobileExplorer(false);
        return;
      }
      closeSidebar();
    });
    function activeTrapContainer() {
      if (isMobileUI()) {
        var s = document.querySelector(".left.sidebar.open");
        if (s) return s;
      }
      var m = document.getElementById("hamburger-menu");
      if (m && m.classList.contains("open")) return m;
      return null;
    }
    function trapFocusables(container) {
      return Array.prototype.slice.call(
        container.querySelectorAll(
          'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
        )
      ).filter(function(el) {
        return el.offsetParent !== null || el === document.activeElement;
      });
    }
    document.addEventListener("keydown", function(e) {
      if (e.key !== "Tab") return;
      var c = activeTrapContainer();
      if (!c) return;
      var f = trapFocusables(c);
      if (!f.length) return;
      var first = f[0];
      var last2 = f[f.length - 1];
      var active = document.activeElement;
      if (e.shiftKey) {
        if (active === first || !c.contains(active)) {
          e.preventDefault();
          last2.focus();
        }
      } else if (active === last2 || !c.contains(active)) {
        e.preventDefault();
        first.focus();
      }
    });
    var _lbScriptLoading = false;
    function ensureLightboxScript() {
      if (window.__hbLightboxReady || _lbScriptLoading) return;
      if (getSlug() === "index") return;
      var article = document.querySelector("article");
      if (!article || !article.querySelector("img")) return;
      _lbScriptLoading = true;
      var sc = document.createElement("script");
      sc.src = getBp() + "/static/lightbox.js" + LAZY_REV;
      sc.async = true;
      sc.onload = function() {
        window.__hbLightboxReady = true;
      };
      sc.onerror = function() {
        _lbScriptLoading = false;
      };
      document.body.appendChild(sc);
    }
    ensureLightboxScript();
    onNav(ensureLightboxScript);
    function initCardSpotlight() {
      var fine = window.matchMedia && window.matchMedia("(hover: hover) and (pointer: fine)").matches;
      if (!fine) return;
      function ensureSpots() {
        document.querySelectorAll(".glass-card, .shelf-card").forEach(function(card) {
          if (!card.querySelector(".card-spot")) {
            var s = document.createElement("span");
            s.className = "card-spot";
            card.appendChild(s);
          }
        });
      }
      ensureSpots();
      onNav(ensureSpots);
      var ticking = false;
      document.addEventListener(
        "pointermove",
        function(e) {
          var card = e.target && e.target.closest ? e.target.closest(".glass-card, .shelf-card") : null;
          if (!card || !card.querySelector(".card-spot")) return;
          if (ticking) return;
          ticking = true;
          requestAnimationFrame(function() {
            var r = card.getBoundingClientRect();
            card.style.setProperty("--mx", (e.clientX - r.left).toFixed(1) + "px");
            card.style.setProperty("--my", (e.clientY - r.top).toFixed(1) + "px");
            ticking = false;
          });
        },
        { passive: true }
      );
    }
    var _swRegistered = false;
    function registerSW() {
      if (_swRegistered) return;
      _swRegistered = true;
      if (!("serviceWorker" in navigator) || !window.isSecureContext) return;
      if (location.hostname === "localhost" || location.hostname === "127.0.0.1") return;
      navigator.serviceWorker.register(getBp() + "/sw.js", { updateViaCache: "none" }).then(function(reg) {
        if (reg && reg.update) reg.update().catch(function() {
        });
        document.addEventListener("visibilitychange", function() {
          if (document.visibilityState === "visible" && reg && reg.update)
            reg.update().catch(function() {
            });
        });
      }).catch(function() {
      });
    }
    var _bttShown = false;
    function bttOnScroll() {
      var btn = document.getElementById("back-to-top");
      if (!btn) return;
      var y = window.scrollY || document.documentElement.scrollTop || 0;
      var show = y > 500;
      if (show !== _bttShown) {
        _bttShown = show;
        btn.classList.toggle("show", show);
      }
    }
    function initBackToTop() {
      if (document.getElementById("back-to-top")) return;
      var btn = document.createElement("button");
      btn.id = "back-to-top";
      btn.type = "button";
      btn.setAttribute("aria-label", "回到顶部");
      btn.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="18 15 12 9 6 15"></polyline></svg>';
      document.body.appendChild(btn);
      btn.addEventListener("click", function() {
        try {
          window.scrollTo({ top: 0, behavior: "smooth" });
        } catch (e) {
          window.scrollTo(0, 0);
        }
      });
    }
    window.addEventListener("scroll", bttOnScroll, { passive: true });
    onNav(bttOnScroll);
    var _rpTicking = false;
    function rpOnScroll() {
      if (_rpTicking) return;
      _rpTicking = true;
      requestAnimationFrame(function() {
        var h = document.documentElement;
        var max = h.scrollHeight - h.clientHeight;
        var p = max > 0 ? window.scrollY / max : 0;
        var bar = document.getElementById("reading-progress");
        if (bar) bar.style.width = Math.min(100, Math.max(0, p * 100)).toFixed(2) + "%";
        _rpTicking = false;
      });
    }
    function ensureReadingProgress() {
      var slug = getSlug();
      try {
        slug = decodeURIComponent(slug);
      } catch (e) {
      }
      slug = slug.replace(/\.html$/, "");
      var noBar = ["index", "个人博客", "关于", "留言", "tags"];
      var isArticle = slug !== "404" && !slug.endsWith("/index") && noBar.indexOf(slug.split("/")[0]) === -1;
      var el = document.getElementById("reading-progress");
      if (isArticle) {
        if (!el) {
          var d = document.createElement("div");
          d.id = "reading-progress";
          document.body.appendChild(d);
        }
      } else if (el && el.parentNode) {
        el.parentNode.removeChild(el);
      }
    }
    window.addEventListener("scroll", rpOnScroll, { passive: true });
    onNav(ensureReadingProgress);
    function warmImage(src) {
      if (!src) return;
      try {
        var pre = new Image();
        pre.fetchPriority = "low";
        pre.decoding = "async";
        pre.src = src;
        if (pre.decode) pre.decode().catch(function() {
        });
      } catch (e) {
      }
    }
    function primeHeroImages() {
      if (window.matchMedia("(max-width:768px)").matches) {
        warmImage("/static/hero-light-1280.webp?v=hero3");
        warmImage("/static/hero-dark-1280.webp?v=hero3");
      } else {
        warmImage("/static/hero-light-1920.webp?v=hero3");
        warmImage("/static/hero-dark-1920.webp?v=hero3");
      }
    }
    function loadEggScript() {
      if (window.__eggLoaded) return;
      window.__eggLoaded = true;
      var s = document.createElement("script");
      s.src = getBp() + "/static/egg.js" + LAZY_REV;
      s.async = true;
      s.onerror = function() {
        window.__eggLoaded = false;
      };
      document.body.appendChild(s);
    }
    function initScrollHints() {
      function attach(el) {
        var wrap2 = el.parentElement;
        if (!wrap2 || !wrap2.classList.contains("scroll-hint")) {
          wrap2 = document.createElement("div");
          wrap2.className = "scroll-hint";
          el.parentNode.insertBefore(wrap2, el);
          wrap2.appendChild(el);
          var host = wrap2.parentElement;
          if (host && (host.tagName === "ARTICLE" || host.classList.contains("markdown-preview-view"))) {
            wrap2.classList.add("sh-top");
          }
        }
        if (el.__shUpdate) {
          el.__shUpdate();
          return;
        }
        var update = function() {
          var max = el.scrollWidth - el.clientWidth;
          wrap2.classList.toggle("sh-left", el.scrollLeft > 2);
          wrap2.classList.toggle("sh-right", max > 2 && el.scrollLeft < max - 2);
        };
        el.__shUpdate = update;
        el.addEventListener("scroll", update, { passive: true });
        window.addEventListener("resize", update);
        if (window.ResizeObserver) {
          new ResizeObserver(update).observe(el);
        }
        update();
      }
      Array.prototype.forEach.call(
        document.querySelectorAll(".table-container, .katex-display"),
        attach
      );
      Array.prototype.forEach.call(document.querySelectorAll("article p"), function(p) {
        var math = p.firstElementChild;
        if (!math || math !== p.lastElementChild || !math.classList.contains("katex")) return;
        if (p.textContent.trim() !== math.textContent.trim()) return;
        if (p.classList.contains("math-scroll")) {
          attach(p);
          return;
        }
        if (math.getClientRects().length <= 1 && p.scrollWidth <= p.clientWidth + 2) return;
        p.classList.add("math-scroll");
        attach(p);
      });
    }
    onNav(initScrollHints);
    window.addEventListener("load", initScrollHints);
    if (document.fonts && document.fonts.ready && document.fonts.ready.then) {
      document.fonts.ready.then(initScrollHints);
    }
    function init() {
      getBp();
      registerSW();
      initBackToTop();
      ensureReadingProgress();
      syncThemeColor();
      document.addEventListener("themechange", syncThemeColor);
      rebuildUI();
      injectHomeLink();
      injectMobileNavMenu();
      hideNavItem("个人博客");
      initMobilePanel();
      bindHamburgerDelegate();
      initCardSpotlight();
      restoreFontSize();
      restoreBg();
      restoreFontColor();
      restoreLock();
      initFontManager();
      var rq = window.requestIdleCallback || function(fn) {
        setTimeout(fn, 2e3);
      };
      if (isHomeSlug(getSlug())) rq(primeHeroImages, { timeout: 2500 });
      applyAutoBg(getSlug());
      document.addEventListener("click", function(e) {
        var sidebar = document.querySelector(".left.sidebar");
        var navT = document.querySelector("#nav-toggle-btn");
        var hb = document.querySelector("#hamburger-btn");
        var inHb = hb && e.target && hb.contains(e.target);
        var inExplorer = e.target && e.target.closest && e.target.closest(".explorer");
        if (!inHb && !inExplorer && sidebar && sidebar.classList.contains("open") && !sidebar.contains(e.target) && navT && !navT.contains(e.target)) {
          closeSidebar();
        }
      });
      loadDailyQuote();
      lazyLoadImages();
      rq(loadEggScript, { timeout: 2500 });
      document.addEventListener(
        "pointerdown",
        function() {
          loadEggScript();
        },
        { once: true, capture: true }
      );
      initScrollHints();
    }
    var _ci = null;
    function loadCI() {
      if (_ci) return Promise.resolve(_ci);
      if (typeof fetchData !== "undefined" && typeof fetchData.then === "function") {
        return fetchData.then(function(d) {
          _ci = d.content || d;
          return _ci;
        }).catch(function() {
          return null;
        });
      }
      var ctrl = new AbortController();
      var tm = setTimeout(function() {
        ctrl.abort();
      }, 1e4);
      return fetch(getBp() + "/static/contentIndexSlim.json", { signal: ctrl.signal }).then(function(r) {
        if (!r.ok) throw Error();
        return r.json();
      }).then(function(d) {
        clearTimeout(tm);
        _ci = d.content || d;
        return _ci;
      }).catch(function() {
        clearTimeout(tm);
        return null;
      });
    }
    function insertPrevNext() {
      function escHtml(s) {
        return String(s == null ? "" : s).replace(/[&<>"']/g, function(c) {
          return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
        });
      }
      var slug = getSlug();
      if (!slug || slug === "index") return;
      var parts = slug.split("/");
      if (parts.length < 2) return;
      var parent = parts.slice(0, -1).join("/");
      loadCI().then(function(data) {
        if (!data) return;
        var siblings = Object.keys(data).filter(function(k) {
          var p2 = k.split("/");
          p2.pop();
          return p2.join("/") === parent && k !== slug && k !== parent + "/index";
        });
        if (!siblings.length) return;
        siblings.sort(function(a, b) {
          return a.split("/").pop().localeCompare(b.split("/").pop(), void 0, { numeric: true, sensitivity: "base" });
        });
        var idx = siblings.findIndex(function(s) {
          return s.localeCompare(slug, void 0, { numeric: true, sensitivity: "base" }) > 0;
        });
        if (idx === -1) idx = siblings.length;
        var prev = idx > 0 ? siblings[idx - 1] : null;
        var next = idx < siblings.length ? siblings[idx] : null;
        var el = document.getElementById("chapter-nav");
        if (!el) {
          el = document.createElement("div");
          el.id = "chapter-nav";
          var ins = document.querySelector(".center > hr") || document.querySelector(".center");
          if (ins) ins.parentNode.insertBefore(el, ins.nextSibling);
        }
        var p = prev ? '<a href="/' + escHtml(prev) + '" class="cn-prev">← ' + escHtml(data[prev]?.title || prev.split("/").pop()) + "</a>" : "";
        var n = next ? '<a href="/' + escHtml(next) + '" class="cn-next">' + escHtml(data[next]?.title || next.split("/").pop()) + " →</a>" : "";
        el.innerHTML = p + '<span class="cn-spacer"></span>' + n;
        if (!document.getElementById("cn-styles")) {
          var st = document.createElement("style");
          st.id = "cn-styles";
          st.textContent = "#chapter-nav{display:flex;align-items:center;justify-content:space-between;margin:1.2rem 0 0.8rem;padding:0 0.5rem;gap:1rem}.cn-prev,.cn-next{color:var(--secondary);text-decoration:none;font-weight:600;font-size:0.88rem;transition:opacity 0.2s;max-width:45%;word-break:break-word}.cn-prev:hover,.cn-next:hover{opacity:0.65}.cn-next{text-align:right}.cn-spacer{flex:1}";
          document.head.appendChild(st);
        }
      });
    }
    onNav(insertPrevNext);
    document.addEventListener("DOMContentLoaded", function() {
      insertPrevNext();
    });
    var themeObserver = new MutationObserver(function() {
      refreshFcButtons();
      refreshBgButtons();
      applyAutoBg(getSlug());
      var fc = localStorage.getItem(FONT_COLOR_KEY);
      if (fc === "auto" || !fc) setFontColor("auto");
    });
    function startObserver() {
      var el = document.documentElement;
      themeObserver.observe(el, { attributes: true, attributeFilter: ["data-theme", "saved-theme"] });
    }
    if (document.readyState === "loading")
      document.addEventListener("DOMContentLoaded", function() {
        init();
        startObserver();
      });
    else {
      init();
      startObserver();
    }
  })();
  (function() {
    function boot() {
      var bp = document.body && document.body.getAttribute("data-basepath") || "";
      var path = decodeURIComponent(location.pathname);
      var navKey = "";
      if (path === "/" || path === "/index.html") navKey = "home";
      else if (path.indexOf("/计算机入门指南") === 0) navKey = "cs";
      else if (path.indexOf("/随笔") === 0) navKey = "essay";
      else if (path.indexOf("/杂谈") === 0) navKey = "misc";
      else if (path.indexOf("/留言") === 0) navKey = "guest";
      else if (path.indexOf("/关于") === 0) navKey = "about";
      if (navKey) {
        var links = document.querySelectorAll(
          ".top-nav a[data-nav], .mobile-nav-menu a[data-nav], .mobile-drawer-brand[data-nav]"
        );
        for (var i = 0; i < links.length; i++) {
          if (links[i].getAttribute("data-nav") === navKey)
            links[i].setAttribute("aria-current", "page");
        }
      }
      function esc(s) {
        return String(s == null ? "" : s).replace(/[&<>"']/g, function(c) {
          return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
        });
      }
      function sectionLabel(seg) {
        if (seg === "计算机入门指南") return "计算机专栏";
        if (seg === "随笔") return "随笔";
        if (seg === "杂谈") return "杂谈";
        return "";
      }
      function excerpt(s) {
        var t = String(s == null ? "" : s).replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
        if (t.length > 110) t = t.slice(0, 110) + "…";
        return t;
      }
      function fmtDate(d) {
        if (!d) return "";
        var dt = new Date(d);
        if (isNaN(dt.getTime())) return "";
        var m = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
        return m[dt.getMonth()] + " " + ("0" + dt.getDate()).slice(-2) + ", " + dt.getFullYear();
      }
      function wordCount(s) {
        return String(s == null ? "" : s).replace(/\s+/g, "").length;
      }
      var PAGE_SIZE = 12;
      function masonrify(el) {
        var wrap2 = el.querySelector(".post-cards");
        if (!wrap2) return;
        var cards = Array.prototype.slice.call(wrap2.querySelectorAll(".post-card"));
        if (!cards.length) return;
        var timer = null;
        function layout() {
          if (!window.matchMedia("(min-width: 701px)").matches) {
            cards.forEach(function(c) {
              wrap2.appendChild(c);
            });
            return;
          }
          var cols = wrap2.querySelectorAll(".masonry-col");
          var a, b;
          if (cols.length < 2) {
            wrap2.innerHTML = "";
            a = document.createElement("div");
            a.className = "masonry-col";
            b = document.createElement("div");
            b.className = "masonry-col";
            wrap2.appendChild(a);
            wrap2.appendChild(b);
          } else {
            a = cols[0];
            b = cols[1];
          }
          a.innerHTML = "";
          b.innerHTML = "";
          var h = [0, 0];
          for (var k = 0; k < cards.length; k++) {
            var i3 = h[0] <= h[1] ? 0 : 1;
            (i3 === 0 ? a : b).appendChild(cards[k]);
            h[i3] += cards[k].offsetHeight + 16;
          }
        }
        function relayout() {
          clearTimeout(timer);
          timer = setTimeout(layout, 30);
        }
        var imgs = wrap2.querySelectorAll(".post-card-thumb img");
        for (var i2 = 0; i2 < imgs.length; i2++) {
          if (!imgs[i2].complete) imgs[i2].addEventListener("load", relayout);
          imgs[i2].addEventListener("error", relayout);
        }
        layout();
        setTimeout(layout, 60);
        setTimeout(layout, 400);
        if (!wrap2.__hbMasonryLoad) {
          wrap2.__hbMasonryLoad = true;
          window.addEventListener("load", relayout, { once: true });
        }
        if (!wrap2.__hbMasonryResize) {
          wrap2.__hbMasonryResize = true;
          window.addEventListener("resize", relayout, { passive: true });
        }
      }
      function renderInto(el, ci, sections) {
        var posts = [];
        Object.keys(ci).forEach(function(k) {
          var segs = k.split("/");
          if (segs[segs.length - 1] === "index") return;
          var section = segs.length > 1 ? segs[0] : "";
          if (sections && sections.indexOf(section) === -1) return;
          var item = ci[k] || {};
          posts.push({
            title: item.title || segs[segs.length - 1],
            url: "/" + k,
            section,
            text: item.content || "",
            date: item.date || "",
            desc: item.description || "",
            cover: item.cover || ""
          });
        });
        posts.sort(function(a, b) {
          var ta = a.date ? new Date(a.date).getTime() : 0;
          var tb = b.date ? new Date(b.date).getTime() : 0;
          if (ta !== tb) return tb - ta;
          return a.url.localeCompare(b.url, void 0, { numeric: true });
        });
        if (!posts.length) {
          el.innerHTML = '<p class="latest-empty">暂无文章</p>';
          return;
        }
        var page = 0;
        var pages = Math.ceil(posts.length / PAGE_SIZE);
        function cardHTML(p) {
          var desc = p.desc ? String(p.desc).replace(/\s+/g, " ").trim() : excerpt(p.text);
          var meta = fmtDate(p.date);
          var wc = wordCount(p.text);
          if (wc) meta += (meta ? " · " : "") + wc + " 字";
          var inner = '<span class="post-card-meta">' + esc(meta) + '</span><span class="post-card-title">' + esc(p.title) + "</span>" + (desc ? '<span class="post-card-desc">' + esc(desc) + "</span>" : "");
          if (p.cover) {
            var coverSrc = p.cover;
            var coverPath = coverSrc.split(/[?#]/)[0];
            if (coverPath.startsWith("/images/")) {
              var basePath = document.body && document.body.getAttribute("data-basepath") || "";
              coverSrc = basePath + "/static/covers/" + coverPath.slice("/images/".length).replace(/\.[^.]+$/, ".webp");
            }
            return '<a class="post-card has-cover" href="' + esc(p.url) + '"><span class="post-card-thumb"><img src="' + esc(coverSrc) + '" alt="" loading="lazy"></span><span class="post-card-body">' + inner + "</span></a>";
          }
          return '<a class="post-card" href="' + esc(p.url) + '">' + inner + "</a>";
        }
        function paint() {
          var start = page * PAGE_SIZE;
          var slice = posts.slice(start, start + PAGE_SIZE);
          var html = '<div class="post-cards">';
          slice.forEach(function(p) {
            html += cardHTML(p);
          });
          html += "</div>";
          if (pages > 1) {
            html += '<div class="post-pager"><button type="button" class="pager-btn" data-dir="prev"' + (page === 0 ? " disabled" : "") + '>上一页</button><span class="pager-info">' + (page + 1) + " / " + pages + '</span><button type="button" class="pager-btn" data-dir="next"' + (page >= pages - 1 ? " disabled" : "") + ">下一页</button></div>";
          }
          el.innerHTML = html;
          masonrify(el);
        }
        el.onclick = function(ev) {
          var t = ev.target && ev.target.closest ? ev.target.closest(".pager-btn") : null;
          if (!t || t.disabled) return;
          var dir = t.getAttribute("data-dir");
          if (dir === "prev" && page > 0) page--;
          else if (dir === "next" && page < pages - 1) page++;
          else return;
          paint();
          try {
            el.scrollIntoView({ behavior: "smooth", block: "start" });
          } catch (e) {
          }
        };
        paint();
      }
      var _slimPromise = null;
      function getSlim() {
        if (_slimPromise) return _slimPromise;
        if (typeof fetchData !== "undefined" && typeof fetchData.then === "function") {
          _slimPromise = fetchData.then(function(d) {
            return d && d.content || d || {};
          }).catch(function() {
            _slimPromise = null;
            return {};
          });
          return _slimPromise;
        }
        _slimPromise = fetch(bp + "/static/contentIndexSlim.json").then(function(r) {
          if (!r.ok) throw new Error();
          return r.json();
        }).then(function(d) {
          return d && d.content || d || {};
        }).catch(function(e) {
          _slimPromise = null;
          throw e;
        });
        return _slimPromise;
      }
      function buildCsNav() {
        var slug = document.body && document.body.getAttribute("data-slug") || "";
        var isCs = slug.indexOf("计算机入门指南") === 0;
        document.body.classList.toggle("cs-page", isCs);
        var old = document.querySelector(".left.sidebar .cs-nav");
        if (old && old.parentNode) old.parentNode.removeChild(old);
        if (!isCs) return;
        var side = document.querySelector(".left.sidebar");
        if (!side) return;
        getSlim().then(function(ci) {
          var rootPrefix = "计算机入门指南/";
          var rootTitle = "计算机入门指南";
          var groups = {};
          var groupOrder = [];
          Object.keys(ci).forEach(function(k) {
            if (k.indexOf(rootPrefix) !== 0) return;
            var rest = k.slice(rootPrefix.length);
            if (rest === "index") {
              rootTitle = ci[k].title || rootTitle;
              return;
            }
            var parts = rest.split("/");
            if (parts.length !== 2) return;
            var sub = parts[0];
            if (!groups[sub]) {
              groups[sub] = { title: sub, posts: [] };
              groupOrder.push(sub);
            }
            if (parts[1] === "index") {
              groups[sub].title = ci[k].title || groups[sub].title;
            } else {
              groups[sub].posts.push({ url: "/" + k, title: ci[k].title || parts[1] });
            }
          });
          groupOrder.sort(function(a, b) {
            return a.localeCompare(b, void 0, { numeric: true });
          });
          var here = decodeURIComponent(location.pathname).replace(/\/+$/, "");
          var rootUrl = "/" + rootPrefix.slice(0, -1);
          var html = '<div class="cs-nav"><a class="cs-nav-head" href="' + esc(rootUrl) + '">' + esc(rootTitle) + "</a>";
          groupOrder.forEach(function(sub) {
            var g = groups[sub];
            var gUrl = "/" + rootPrefix + sub;
            var gActive = here === gUrl ? ' class="cs-nav-group-title active"' : ' class="cs-nav-group-title"';
            html += '<div class="cs-nav-group"><a' + gActive + ' href="' + esc(gUrl) + '">' + esc(g.title) + "</a>";
            g.posts.sort(function(a, b) {
              return a.url.localeCompare(b.url, void 0, { numeric: true });
            });
            g.posts.forEach(function(p) {
              var active = here === p.url ? ' class="active"' : "";
              html += "<a" + active + ' href="' + esc(p.url) + '">' + esc(p.title) + "</a>";
            });
            html += "</div>";
          });
          html += "</div>";
          var prev = side.querySelectorAll(".cs-nav");
          for (var q = 0; q < prev.length; q++) prev[q].parentNode.removeChild(prev[q]);
          side.insertAdjacentHTML("afterbegin", html);
        }).catch(function() {
        });
      }
      function loadCards() {
        var boxes = [];
        var home = document.getElementById("latest-posts");
        if (home) boxes.push({ el: home, sections: ["随笔", "杂谈"] });
        var list = document.querySelectorAll(".section-posts[data-section]");
        for (var i2 = 0; i2 < list.length; i2++)
          boxes.push({ el: list[i2], sections: [list[i2].getAttribute("data-section")] });
        if (!boxes.length) return;
        getSlim().then(function(ci) {
          boxes.forEach(function(b) {
            renderInto(b.el, ci, b.sections);
          });
        }).catch(function(e) {
          console.error("文章列表加载失败", e);
          boxes.forEach(function(b) {
            b.el.innerHTML = '<p class="latest-empty">文章列表加载失败</p>';
          });
        });
      }
      loadCards();
      buildCsNav();
    }
    var _cardTimer = null;
    function schedule() {
      clearTimeout(_cardTimer);
      _cardTimer = setTimeout(boot, 0);
    }
    window.__hbOnNav(schedule);
    window.__hbOnRender(schedule);
    window.addEventListener("pageshow", schedule);
    if (document.readyState === "loading")
      document.addEventListener("DOMContentLoaded", schedule);
    else schedule();
  })();
  (function() {
    var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    var _tbLastY = 0;
    function topbarScroll() {
      var bar = document.getElementById("top-bar");
      if (!bar) return;
      var y = window.scrollY || document.documentElement.scrollTop || 0;
      bar.classList.toggle("scrolled", y > 6);
      var desktop = window.matchMedia && window.matchMedia("(min-width: 801px)").matches;
      if (!desktop) {
        bar.classList.remove("tb-hidden");
        _tbLastY = y;
        return;
      }
      var dy = y - _tbLastY;
      if (y <= 120) bar.classList.remove("tb-hidden");
      else if (dy > 4) bar.classList.add("tb-hidden");
      else if (dy < -4) bar.classList.remove("tb-hidden");
      _tbLastY = y;
    }
    var motionCleanups = [];
    function setupReveal() {
      if (reduce || typeof IntersectionObserver === "undefined") return;
      motionCleanups.forEach(function(cleanup) {
        cleanup();
      });
      motionCleanups = [];
      var nodes = [];
      if (document.body && document.body.getAttribute("data-slug") === "index") {
        var hm = document.querySelector('[data-slug="index"] .home-main');
        if (hm) {
          var f = hm.querySelector(".friend-link");
          if (f) nodes.push(f);
          var pc = hm.querySelector(".pinned-card");
          if (pc) nodes.push(pc);
        }
      }
      if (!nodes.length) return;
      for (var n = 0; n < nodes.length; n++) {
        var el = nodes[n];
        if (el.dataset.hbMotionSeen === "true") continue;
        animate(el, { opacity: 0, y: 18 }, { duration: 0 });
        (function(target, index) {
          motionCleanups.push(
            inView(
              target,
              function(visibleTarget) {
                if (visibleTarget.dataset.hbMotionSeen === "true") return;
                visibleTarget.dataset.hbMotionSeen = "true";
                animate(
                  visibleTarget,
                  { opacity: [0, 1], y: [18, 0] },
                  {
                    duration: 0.55,
                    delay: Math.min(index, 8) * 0.06,
                    ease: [0.22, 1, 0.36, 1]
                  }
                );
              },
              { amount: 0.1, margin: "0px 0px -6% 0px" }
            )
          );
        })(el, n);
      }
    }
    function sectionHead() {
      var lp = document.getElementById("latest-posts");
      if (!lp || !lp.querySelector(".post-card")) return;
      var prev = lp.previousElementSibling;
      if (prev && prev.classList && prev.classList.contains("hb-section-head")) return;
      var h = document.createElement("div");
      h.className = "hb-section-head";
      h.innerHTML = '<span class="hb-section-eyebrow">LATEST</span><span class="hb-section-title">最新文章</span>';
      lp.parentNode.insertBefore(h, lp);
    }
    function onNav() {
      topbarScroll();
      setupReveal();
      sectionHead();
    }
    document.addEventListener("scroll", topbarScroll, { passive: true });
    window.addEventListener("resize", topbarScroll, { passive: true });
    window.__hbOnNav(onNav);
    window.__hbOnRender(onNav);
    window.addEventListener("pageshow", onNav);
    if (document.readyState === "loading")
      document.addEventListener("DOMContentLoaded", onNav);
    else onNav();
    setTimeout(onNav, 400);
    setTimeout(onNav, 1200);
  })();
})();
