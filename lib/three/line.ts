import * as THREE from 'three'

/** Ligne par points donnés, ses angles arrondis au rayon `radius` au plus ; droite partout ailleurs. */
export class RoundedLine extends THREE.Curve<THREE.Vector3> {
  readonly pts: THREE.Vector3[]
  constructor(p: THREE.Vector3[], radius: number) {
    super()
    this.pts = [p[0]]
    for (let i = 1; i < p.length - 1; i++) {
      const [a, b] = [p[i - 1].clone().sub(p[i]), p[i + 1].clone().sub(p[i])]
      const [la, lb] = [a.length(), b.length()]
      a.divideScalar(la)
      b.divideScalar(lb)
      const half = a.angleTo(b) / 2
      // recul depuis l'angle : jamais plus de la moitié d'un côté
      const back = Math.min(radius / Math.tan(half), la * 0.49, lb * 0.49)
      const [from, to] = [p[i].clone().addScaledVector(a, back), p[i].clone().addScaledVector(b, back)]
      const curve = new THREE.QuadraticBezierCurve3(from, p[i], to)
      this.pts.push(...curve.getPoints(10))
    }
    this.pts.push(p[p.length - 1])
  }
  override getPoint(t: number, target = new THREE.Vector3()) {
    const at = t * (this.pts.length - 1)
    const i = Math.min(Math.floor(at), this.pts.length - 2)
    return target.lerpVectors(this.pts[i], this.pts[i + 1], at - i)
  }
  // un anneau du tube par point : les virages en ont beaucoup, les droites deux
  override getPointAt(t: number, target?: THREE.Vector3) {
    return this.getPoint(t, target)
  }
  override getTangentAt(t: number, target = new THREE.Vector3()) {
    const i = Math.round(t * (this.pts.length - 1))
    return target.subVectors(this.pts[Math.min(i + 1, this.pts.length - 1)], this.pts[Math.max(i - 1, 0)]).normalize()
  }
}
