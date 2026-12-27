// These rooms have bespoke floor plans. Keep the same conversational distance
// as createRoom and leave a clear approach from the south entrance.
function host(person, x, z) {
  return {
    id: 'host',
    person,
    word: 'человек',
    at: [x, 0.93, z],
    size: [0.55, 1.8, 0.5],
    pos: [x, z + 1.38],
  }
}

export const studyHosts = {
  museum: host('tatyana', -2.67, -0.5),
  library: host('artem', 2.75, -0.68),
  old: host('sergey', -2.68, 0.52),
  bunker: host('elena', -3.2, -0.68),
  archive: host('larisa', 2.86, -0.52),
  university: host('denis', -2.12, -0.54),
}
