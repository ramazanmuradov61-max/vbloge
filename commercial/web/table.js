import read from 'read-excel-file'
import Papa from 'papaparse'
export const template =
  'name,handle,email,city,region,category,platform,nickname,followers,reach,views,likes,comments,er,source,measured_on,format,price,photo'
export async function table(file) {
  if (!file?.size || file.size > 2000000) throw Error('Выберите таблицу до 2 МБ')
  let data
  if (/\.xlsx$/i.test(file.name)) data = await read(file)
  else {
    const csv = Papa.parse((await file.text()).replace(/^\uFEFF/, ''), {
      skipEmptyLines: 'greedy',
      delimitersToGuess: [',', ';', '\t'],
    })
    if (csv.errors.length) throw Error('Проверьте разделители и кавычки CSV')
    data = csv.data
  }
  const keys = data.shift()?.map((k) => String(k).trim().toLowerCase())
  if (
    !keys ||
    !data.length ||
    data.length > 100 ||
    new Set(keys).size !== keys.length ||
    keys.some((k) => !template.split(',').includes(k)) ||
    template
      .split(',')
      .slice(0, 6)
      .some((k) => k !== 'email' && !keys.includes(k))
  )
    throw Error('Проверьте заголовки по шаблону и количество строк от 1 до 100')
  return data.map((r) =>
    Object.fromEntries(
      keys.map((k, i) => [
        k,
        r[i] instanceof Date ? r[i].toISOString().slice(0, 10) : String(r[i] ?? '').trim(),
      ]),
    ),
  )
}
