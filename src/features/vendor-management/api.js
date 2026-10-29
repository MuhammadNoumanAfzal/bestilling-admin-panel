import { executeProtectedGraphqlRequest } from "../../app/api/protectedGraphqlClient.js";
import { createProfileApi } from "./profileClient.js";
import { createManagementApi } from "./client.js";
import { createOrderManagementApi } from "./orderClient.js";
export const managementApi = createManagementApi(executeProtectedGraphqlRequest);

export const orderManagementApi = createOrderManagementApi(executeProtectedGraphqlRequest, managementApi);

export const profileApi = createProfileApi(executeProtectedGraphqlRequest, managementApi);
