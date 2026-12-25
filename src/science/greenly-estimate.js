import data from './greenly-data.json' with { type: 'json' };

export { data };

export function estimateGreenly({ model, task, training, inference, requests }) {
  const profile = data.models.find(item => item.id === model);
  const activity = data.tasks.find(item => item.id === task);
  const trainingGrid = data.locations.find(item => item.id === training);
  const inferenceGrid = data.locations.find(item => item.id === inference);
  if (!profile || !activity || !trainingGrid || !inferenceGrid) throw new Error('Lengkapi pilihan model, tugas, dan lokasi.');
  if (!Number.isSafeInteger(requests) || requests < 1) throw new Error('Isi jumlah permintaan dengan bilangan bulat positif.');

  const parameterMillions = profile.billions * 1000;
  const trainingEnergy = parameterMillions * data.trainingKwhPerMillion;
  const inferenceUnitEnergy = profile.kwhPerRequest * activity.multiplier;
  const inferenceEnergy = inferenceUnitEnergy * requests;
  const trainingCarbon = trainingEnergy * (trainingGrid.gramsPerKwh / 1000);
  const inferenceCarbon = inferenceEnergy * (inferenceGrid.gramsPerKwh / 1000);
  const manufacturingCarbon = parameterMillions * data.manufacturingKgPerMillion;
  const perRequestCarbon = inferenceUnitEnergy * (inferenceGrid.gramsPerKwh / 1000);

  return {
    profile, activity, trainingGrid, inferenceGrid, parameterMillions,
    trainingEnergy, inferenceUnitEnergy, inferenceEnergy,
    trainingCarbon, inferenceCarbon, manufacturingCarbon, perRequestCarbon,
    totalEnergy: trainingEnergy + inferenceEnergy,
    totalCarbon: trainingCarbon + inferenceCarbon + manufacturingCarbon
  };
}
