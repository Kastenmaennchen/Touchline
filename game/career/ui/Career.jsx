import React, { useCallback, useEffect, useState } from 'react'
import './career.css'
import './phone.css'
import Menu from './Menu'
import Game from './Game'
import { load, list } from '../store/saves'

export default function Career({ playDemo }) {
  const [world, enter] = useState(null),
    [rows, setRows] = useState(null),
    [error, fail] = useState('')
  const refresh = useCallback(
    () =>
      list()
        .then(setRows)
        .catch((e) => {
          setRows([])
          fail('Saved careers could not be read. ' + e.message)
        }),
    [],
  )
  useEffect(() => {
    if (!world) refresh()
  }, [world])
  async function open(id) {
    fail('')
    try {
      enter(await load(id))
    } catch (e) {
      fail(e.message + ' The save has not been changed. You can open an older checkpoint below.')
    }
  }
  if (world) return <Game key={world.id} world={world} leave={() => enter(null)} replace={enter} />
  return <Menu {...{ rows, error, fail, open, refresh, playDemo }} start={enter} />
}
