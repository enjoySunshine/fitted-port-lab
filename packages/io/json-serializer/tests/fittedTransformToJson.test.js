const test = require('ava')

const modeling = require('@jscad/modeling')
const connectors = require('@jscad/modeling/src/connectors')

const { primitives, transforms } = modeling
const { geom3 } = modeling.geometries

const { serialize } = require('../index.js')

// The lid has a connector on its +X face; the socket is on the box at [5, 0, 0],
// facing -X. The two axes point in opposite directions, and both normals point up.
const lidConnector = connectors.fromPointAxisNormal([1, 0, 0], [1, 0, 0], [0, 0, 1])
const socketConnector = connectors.fromPointAxisNormal([5, 0, 0], [-1, 0, 0], [0, 0, 1])

// Attach the lid to the socket. The connector axes oppose each other, so mirror.
const attachMatrix = connectors.transformationBetween({ mirror: true }, lidConnector, socketConnector)
const lid = () => primitives.cube({ size: 2 })
const fitted = () => transforms.transform(attachMatrix, lid())

const boundingBox = (listofpoints) => [0, 1, 2].map((i) => [
  Math.min(...listofpoints.map((p) => p[i] || 0)),
  Math.max(...listofpoints.map((p) => p[i] || 0))
])

const savedPoints = (json) => {
  const objects = JSON.parse(json[0])
  return objects.reduce((points, object) => {
    if ('polygons' in object) {
      points.push(...object.polygons.reduce((vertices, polygon) => vertices.concat(polygon.vertices), []))
    }
    if ('sides' in object) {
      points.push(...object.sides.reduce((vertices, side) => vertices.concat(side), []))
    }
    if ('points' in object) {
      points.push(...object.points)
    }
    return points
  }, [])
}

test('json serializer: saved vertices follow an attached connector', (t) => {
  const json = serialize({}, fitted())
  const box = boundingBox(savedPoints(json))

  // the lid is 2 wide, centred on the mating face at x=5, so x spans 3..5
  t.deepEqual(box, [[3, 5], [-1, 1], [-1, 1]])
})

test('json serializer: saving after reading the geometry gives the same range', (t) => {
  // a viewer (or any measurement) reads the geometry before saving, which applies
  // the pending transforms in place. Saving must still describe the fitted lid.
  const geometry = fitted()
  geom3.toPoints(geometry)

  const json = serialize({}, geometry)
  t.deepEqual(boundingBox(savedPoints(json)), [[3, 5], [-1, 1], [-1, 1]])
})

test('json serializer: pre-moved lid saves the same range as a direct fit', (t) => {
  // move the lid, then attach it using the connector that travelled with it
  const offset = transforms.translate([3, 4, 0], lid())
  const movedConnector = connectors.transform([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 3, 4, 0, 1], lidConnector)
  const movedFit = transforms.transform(
    connectors.transformationBetween({ mirror: true }, movedConnector, socketConnector),
    offset
  )

  const direct = boundingBox(savedPoints(serialize({}, fitted())))
  const preMoved = boundingBox(savedPoints(serialize({}, movedFit)))
  t.deepEqual(preMoved, direct)
  t.deepEqual(preMoved, [[3, 5], [-1, 1], [-1, 1]])
})

test('json serializer: saving does not mutate the given geometry', (t) => {
  const geometry = fitted()
  const before = geometry.transforms.slice()
  serialize({}, geometry)
  t.deepEqual(geometry.transforms, before)
  // the geometry still describes the fitted lid through the public API
  t.deepEqual(boundingBox(geom3.toPoints(geometry).flat()), [[3, 5], [-1, 1], [-1, 1]])
})

test('json serializer: standalone moves, rotations and scales keep their ranges', (t) => {
  const box = primitives.cuboid({ size: [4, 2, 2] })

  const moved = transforms.translate([3, 4, 0], primitives.cube({ size: 2 }))
  t.deepEqual(boundingBox(savedPoints(serialize({}, moved))), [[2, 4], [3, 5], [-1, 1]])

  const rotated = transforms.rotateZ(Math.PI / 2, box)
  t.deepEqual(boundingBox(savedPoints(serialize({}, rotated))), [[-1, 1], [-2, 2], [-1, 1]])

  const scaled = transforms.scale([2, 1, 1], box)
  t.deepEqual(boundingBox(savedPoints(serialize({}, scaled))), [[-4, 4], [-1, 1], [-1, 1]])
})

test('json serializer: 2D geometries also save transformed vertices', (t) => {
  const movedGeom2 = transforms.translate([5, 0, 0], primitives.rectangle({ size: [2, 2] }))
  const geom2Points = savedPoints(serialize({}, movedGeom2))
  t.deepEqual(boundingBox(geom2Points), [[4, 6], [-1, 1], [0, 0]])

  const movedPath2 = transforms.translate([5, 0, 0], primitives.line([[0, 0], [2, 0]]))
  const path2Points = savedPoints(serialize({}, movedPath2))
  t.deepEqual(boundingBox(path2Points), [[5, 7], [0, 0], [0, 0]])
})
