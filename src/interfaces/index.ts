export interface Project {
    id: number
    title: string
    description: string
    municipality: string
    layers: Layer[]
}

export interface Layer {
    id: number
    title: string
    description: string
    file: string
    original_filename: string
    subgroup: string | null
    style: string | null
    is_basis: 1 | 0
    is_public: 1 | 0
    projects: Project[]
}