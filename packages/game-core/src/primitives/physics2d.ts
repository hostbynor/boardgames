export interface Body2D {
  id: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  mass: number;
  active: boolean;
}

export interface PhysicsBounds {
  width: number;
  height: number;
  friction: number;
  restitution: number;
}

/**
 * Deterministic fixed-timestep 2D circle physics solver (pure TS).
 * Used for Bowling & Bi-a lỗ so server and offline client match identically.
 */
export function stepPhysics2D(
  bodies: Body2D[],
  bounds: PhysicsBounds,
  dt = 1 / 60,
  maxSteps = 240,
): Body2D[] {
  const state = bodies.map((b) => ({ ...b }));

  for (let step = 0; step < maxSteps; step++) {
    let anyMoving = false;

    for (const b of state) {
      if (!b.active) continue;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.vx *= bounds.friction;
      b.vy *= bounds.friction;

      if (Math.hypot(b.vx, b.vy) < 4) {
        b.vx = 0;
        b.vy = 0;
      } else {
        anyMoving = true;
      }

      if (b.x - b.radius < 0) {
        b.x = b.radius;
        b.vx = Math.abs(b.vx) * bounds.restitution;
      } else if (b.x + b.radius > bounds.width) {
        b.x = bounds.width - b.radius;
        b.vx = -Math.abs(b.vx) * bounds.restitution;
      }

      if (b.y - b.radius < 0) {
        b.y = b.radius;
        b.vy = Math.abs(b.vy) * bounds.restitution;
      } else if (b.y + b.radius > bounds.height) {
        b.y = bounds.height - b.radius;
        b.vy = -Math.abs(b.vy) * bounds.restitution;
      }
    }

    for (let i = 0; i < state.length; i++) {
      const a = state[i];
      if (!a.active) continue;
      for (let j = i + 1; j < state.length; j++) {
        const b = state[j];
        if (!b.active) continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.hypot(dx, dy);
        const minDist = a.radius + b.radius;
        if (dist > 0 && dist < minDist) {
          const nx = dx / dist;
          const ny = dy / dist;
          const overlap = minDist - dist;
          const totalMass = a.mass + b.mass;
          a.x -= nx * overlap * (b.mass / totalMass);
          a.y -= ny * overlap * (b.mass / totalMass);
          b.x += nx * overlap * (a.mass / totalMass);
          b.y += ny * overlap * (a.mass / totalMass);

          const rvx = b.vx - a.vx;
          const rvy = b.vy - a.vy;
          const velAlongNormal = rvx * nx + rvy * ny;
          if (velAlongNormal < 0) {
            const impulse = (-(1 + bounds.restitution) * velAlongNormal) / (1 / a.mass + 1 / b.mass);
            a.vx -= (impulse / a.mass) * nx;
            a.vy -= (impulse / a.mass) * ny;
            b.vx += (impulse / b.mass) * nx;
            b.vy += (impulse / b.mass) * ny;
          }
        }
      }
    }

    if (!anyMoving) break;
  }

  return state;
}
