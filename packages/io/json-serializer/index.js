/*
JSCAD Object to JSON Notation Serialization

## License

Copyright (c) JSCAD Organization

All code released under MIT license

Notes:
1) geom2 conversion to:
     JSON
2) geom3 conversion to:
     JSON
3) path2 conversion to:
     JSON
*/

/**
 * Serializer of JSCAD geometries to JSON strings.
 * @module io/json-serializer
 * @example
 * const { serializer, mimeType } = require('@jscad/json-serializer')
 */

const { geometries, utils } = require('@jscad/modeling')

// Geometries are transformed lazily, i.e. a transform is stored in 'transforms'
// and only applied to the vertices when the geometry is accessed. The vertices
// therefore do not reflect the latest transform until it is applied, and the
// other serializers always apply it before writing any coordinates.
//
// Apply the pending transforms to a shallow clone, so the saved vertices match
// the transformed geometry (e.g. an attached part) without mutating the
// caller's geometries.
const applyTransforms = (object) => {
  if (geometries.geom2.isA(object)) {
    const clone = geometries.geom2.clone(object)
    geometries.geom2.toSides(clone) // updates the sides and resets transforms
    return clone
  }
  if (geometries.geom3.isA(object)) {
    const clone = geometries.geom3.clone(object)
    geometries.geom3.toPolygons(clone) // updates the polygons and resets transforms
    return clone
  }
  if (geometries.path2.isA(object)) {
    const clone = geometries.path2.clone(object)
    geometries.path2.toPoints(clone) // updates the points and resets transforms
    return clone
  }
  return object
}

// Replace all typed arrays in geometries with standard Arrays
// NOTE: 'this' in replacer is the object in which key was found
const replacer = (key, value) => {
  switch (key) {
    case 'transforms':
    case 'plane':
      return Array.from(value)
    case 'points':
    case 'vertices':
      return value.map((v) => Array.from(v))
    case 'sides':
      return value.map((s) => [Array.from(s[0]), Array.from(s[1])])
    default:
      break
  }
  return value
}

/**
 * Serialize the give objects to JSON.
 * @param {Object} options - options for serialization, REQUIRED
 * @param {Object|Array} objects - objects to serialize as JSON
 * @returns {Array} serialized contents as JSON string
 * @alias module:io/json-serializer.serialize
 * @example
 * const geometry = primitives.cube()
 * const jsonData = serializer({}, geometry)
 */
const serialize = (options, ...objects) => {
  const defaults = {
    statusCallback: null
  }
  options = Object.assign({}, defaults, options)

  objects = utils.flatten(objects)

  // apply any pending transforms, so the saved vertices follow the transforms
  objects = objects.map((object) => applyTransforms(object))

  options.statusCallback && options.statusCallback({ progress: 0 })

  const notation = JSON.stringify(objects, replacer)

  options.statusCallback && options.statusCallback({ progress: 100 })

  return [notation]
}

const mimeType = 'application/json'

module.exports = {
  serialize,
  mimeType
}
