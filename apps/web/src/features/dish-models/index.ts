// API publique du module dish-models : modèles 3D (.glb) des plats (table dish_models).
// Le repository n'est PAS exporté : on passe par actions/queries (requireTenant).
export { deleteDishModel, updateDishModel, uploadDishModel } from "./actions";
export { registerGeneratedModel } from "./generated";
export { getRestaurantModels } from "./queries";
export { deleteDishModelSchema, realWidthCmSchema, updateDishModelSchema } from "./schemas";
export { ModelsManager, type ModelsSource } from "./components/models-manager";
export type * from "./types";
