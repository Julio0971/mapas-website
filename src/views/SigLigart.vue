<script setup lang="ts">
import L from 'leaflet'
import type { AxiosError } from 'axios'
import { onMounted, ref, watch } from 'vue'
import type { Layer, Project } from '../interfaces'
import { getMaxTempColor, getMinTempColor, useAxiosErrors, useAxiosRequest, useHandleMultipleRequests } from '../composables'

const projects = ref([] as Project[])
const subgroups = ref([] as string[])
const loading = ref('getting-projects')
const layers_selected = ref([] as number[])
const all_layers = ref([] as { id: number, title: string, is_basis: 1 | 0, file: File | null, geojson: null | L.GeoJSON, subgroup: string | null, style: string | null }[])

// Variable de mapa
let map = {} as L.Map

// Inicializar mapa con cosas básicas
const setMap = () => {
    const osm = L.tileLayer('https://api.maptiler.com/maps/streets/{z}/{x}/{y}.png?key=pvxCaDtZ8y4b6JOS2z7p', {
        maxZoom: 19,
        attribution: '<a href="https://www.maptiler.com/copyright/" target="_blank">&copy;MapTiler</a> <a href="https://www.openstreetmap.org/copyright" target="_blank">&copy;OpenStreetMap contributors</a>'
    })

    const satellite = L.tileLayer('https://api.maptiler.com/maps/hybrid/{z}/{x}/{y}.jpg?key=pvxCaDtZ8y4b6JOS2z7p', {
        maxZoom: 19,
        attribution: '<a href="https://www.maptiler.com/copyright/" target="_blank">&copy;MapTiler</a> <a href="https://www.openstreetmap.org/copyright" target="_blank">&copy;OpenStreetMap contributors</a>',
    })

    L.Marker.prototype.options.icon = L.icon({
        iconUrl: '/img/marker.png',
        iconSize: [30, 30]
    })

    map = L.map('map', {
        layers: [osm]
    }).setView([17.06025, -96.72544], 8)

    const bases = {
        'OSM': osm,
        'Satelital': satellite
    }

    L.control.scale().addTo(map)
    L.control.layers(bases, {}, { collapsed: false }).addTo(map)

    // Cuadro con botones de registro e inicio de sesión
    const info_box = L.control.attribution({
        position: 'topright'
    });

    info_box.onAdd = function () {
        const div = L.DomUtil.create('div')
        
        div.innerHTML = `
            <div
                style="background-color: rgb(239, 238, 255);"
                class="v-alert v-theme--light v-theme-on-light v-alert--density-default v-alert--variant-flat pa-3 rounded-lg"
            >
                Acceso administradores
                <hr class="v-divider v-theme--dark my-3" style="border-style: solid;" aria-orientation="horizontal">
                <a
                    target="_blank"
                    href="https://visor.mysysint.site"
                    class="v-btn v-btn--block v-btn--elevated v-theme--light bg-white v-btn--density-default v-btn--size-default v-btn--variant-elevated v-btn--density-compact"
                >
                    <span class="v-btn__overlay"></span>
                    <span class="v-btn__underlay"></span>
                    <span class="v-btn__content" data-no-activator="">
                        Iniciar sesión
                    </span>
                </a>
            </div>
        `
        
        return div
    }

    info_box.addTo(map)
}

const getProjects = async () => {
    loading.value = 'getting-projects'

    try {
        const response = await useAxiosRequest('get', '/projects/get-all-projects')
        
        projects.value = response.data as Project[]
    } catch (error) {
        useAxiosErrors(error as AxiosError)
    } finally {
        loading.value = ''
    }
}

const getAllLayers = async () => {
    setMap()
    
    loading.value = 'getting-all-layers'

    try {
        const response = await useAxiosRequest('get', '/layers/get-all-layers')
        const layers = response.data as Layer[]
        const urls = layers.filter(l => l.is_public == 1 || l.is_basis == 1).map(l => `/layers/${ l.id }`)
        const responses = await useHandleMultipleRequests(urls)

        all_layers.value = layers.filter(l => l.is_public == 1 || l.is_basis == 1).map((l, i) => {
            const id = l.id
            const geojson = null
            const style = l.style
            const title = l.title
            const is_basis = l.is_basis
            const subgroup = l.subgroup
            const file = responses[i] ? responses[i].data : null

            return { id, title, is_basis, file, geojson, subgroup, style }
        })

        all_layers.value = all_layers.value.map(al => ({
            ...al,
            geojson: null
        }))

        const s = layers.filter(l => l.subgroup).map(l => l.subgroup ?? '')

        subgroups.value = [...new Set(s)]
    } catch (error) {
        useAxiosErrors(error as AxiosError)
    } finally {
        loading.value = ''
    }
}

const onEachFeature = (feature: any, layer: L.Layer) => {
    if (feature.properties) {
        let x = ''

        Object.entries(feature.properties).map((item: any) => {
            x += `${ item[0] }: ${ item[1] }<br>`
        })

        layer.bindPopup(x)
    }
}

watch(() => layers_selected.value, ls => all_layers.value.forEach(al => {
    if (ls.includes(al.id) && al.geojson == null) {
        al.geojson = L.geoJSON(al.file as never, {
            onEachFeature,
            style (feature: any) {
                if (feature && feature.properties && feature.properties.tmin_rango) {
                    return {
                        fillColor: getMinTempColor(feature.properties.tmin_rango),
                        fillOpacity: 0.7,
                        color: 'transparent'
                    }
                } else if (feature && feature.properties && feature.properties.tmax_rango) {
                    return {
                        fillColor: getMaxTempColor(feature.properties.tmax_rango),
                        fillOpacity: 0.7,
                        color: 'transparent'
                    }
                }

                return {
                    fillColor: '#FFF',
                    weight: 3,
                    color: al.style ?? ''
                }
            },
            pointToLayer (_feature: any, latlng: L.LatLng) {
                const icon = L.icon({
                    iconUrl: `/img/${ al.style }`,
                    iconSize: [30, 30]
                });

                return L.marker(latlng, { icon });
            }
        }).addTo(map)
    } else if (!ls.includes(al.id) && al.geojson != null) {
        al.geojson.remove()
        al.geojson = null
    }
}))

onMounted(() => {
    getProjects()
    getAllLayers()
})
</script>

<template>
    <v-card-text>
        <v-row>
            <v-col cols="12" md="3" style="height: calc(100vh - 150px); overflow-y: auto;">
                <Transition name="fade" mode="out-in">
                    <v-skeleton-loader type="card" v-if="loading == 'getting-projects'" />

                    <v-list select-strategy="leaf" open-strategy="multiple" v-model:selected="layers_selected" v-else class="bg-background">
                        <template v-for="project in projects.filter(p => p.layers.filter(l => l.is_public == 1).length > 0)">
                            <v-list-group :value="project.title" fluid>
                                <template v-slot:activator="{ props }">
                                    <v-list-item
                                        v-bind="props"
                                        :title="project.title"
                                    />
                                </template>
                                
                                <v-list-item
                                    :value="layer.id"
                                    density="compact"
                                    :title="layer.title"
                                    v-tooltip="layer.title"
                                    :key="`${ project.title } - ${ layer.title }`"
                                    v-for="layer in project.layers.filter(l => l.is_public == 1)"
                                >
                                    <template #prepend="{ isSelected, select }">
                                        <v-list-item-action>
                                            <v-checkbox-btn :model-value="isSelected" @update:model-value="select" />
                                        </v-list-item-action>

                                        <v-img
                                            width="20"
                                            class="me-4"
                                            :src="`/img/${ layer.style }`"
                                            v-if="layer.style && layer.style.includes('.png')"
                                        />

                                        <v-icon v-else-if="layer.style" icon="fas fa-cube" :color="layer.style" class="me-3" />
                                    </template>
                                </v-list-item>
                            </v-list-group>
                        </template>

                        <v-list-group value="Capas base">
                            <template v-slot:activator="{ props }">
                                <v-list-item
                                    v-bind="props"
                                    title="Capas base"
                                />
                            </template>

                            <v-list-group
                                fluid
                                :value="subgroup"
                                v-for="subgroup in subgroups"
                            >
                                <template v-slot:activator="{ props }">
                                    <v-list-item
                                        v-bind="props"
                                        :title="subgroup"
                                    />
                                </template>

                                <v-list-item
                                    :value="layer.id"
                                    :key="layer.title"
                                    :title="layer.title"
                                    v-tooltip="layer.title"
                                    v-for="layer in all_layers.filter(al => al.is_basis == 1 && al.subgroup == subgroup)"
                                >
                                    <template #prepend="{ isSelected, select }">
                                        <v-list-item-action>
                                            <v-checkbox-btn :model-value="isSelected" @update:model-value="select" />
                                        </v-list-item-action>

                                        <v-icon v-if="layer.style" icon="fas fa-cube" :color="layer.style" class="me-3" />
                                        <v-icon v-else icon="fas fa-cube" color="#d00000" class="me-3" />
                                    </template>
                                </v-list-item>
                            </v-list-group>
                        </v-list-group>
                    </v-list>
                </Transition>
            </v-col>

            <v-col cols="12" md="9">
                <v-skeleton-loader type="card" v-if="loading == 'getting-all-layers'" />

                <div id="map" />
            </v-col>
        </v-row>
    </v-card-text>
</template>

<style>
#map {
    width: 100%;
    height: calc(100vh - 150px);
}

.v-list-item__spacer {
    width: 0px;
}
</style>